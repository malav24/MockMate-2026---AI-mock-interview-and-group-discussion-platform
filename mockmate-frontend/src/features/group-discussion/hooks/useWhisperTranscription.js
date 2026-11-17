import { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveCaptions } from '@/hooks/useLiveCaptions';
import { submitUserTurn } from '../services/discussionApi';

/**
 * useWhisperTranscription — the student's microphone in the discussion.
 *
 * Each contribution is recorded from "mic on" until the student turns the
 * mic off (or pauses for a few seconds after speaking) and is then sent
 * to the server, where Whisper transcribes the completed clip. This is
 * near-real-time, not streaming: the Whisper transcript appears a moment
 * after the contribution ends. While the student speaks, the browser's own
 * speech recognition shows a live preview caption where available.
 *
 * Every clip carries a unique id, so a retried upload can never create a
 * duplicate transcript entry.
 *
 * micStatus: 'unknown' | 'prompt' | 'granted' | 'denied' | 'unavailable'
 * status:    'idle' | 'recording' | 'transcribing' | 'error'
 */
const SILENCE_AFTER_SPEECH_MS = 3200;
const MAX_TURN_MS = 90_000;

const RECORDER_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];

/** Records the microphone track of `media` until stop() (MediaRecorder). */
function startRecorder(media) {
  if (typeof MediaRecorder === 'undefined') return null;
  const mimeType = RECORDER_TYPES.find((type) => MediaRecorder.isTypeSupported?.(type)) ?? '';
  const chunks = [];
  const rec = new MediaRecorder(new MediaStream(media.getAudioTracks()), mimeType ? { mimeType } : undefined);
  rec.ondataavailable = (event) => {
    if (event.data?.size) chunks.push(event.data);
  };
  rec.start(1000);
  return {
    stop: () =>
      new Promise((resolve) => {
        if (rec.state === 'inactive') {
          resolve(chunks.length ? new Blob(chunks, { type: rec.mimeType }) : null);
          return;
        }
        rec.onstop = () => resolve(chunks.length ? new Blob(chunks, { type: rec.mimeType }) : null);
        rec.stop();
      }),
    cancel: () => {
      rec.ondataavailable = null;
      if (rec.state !== 'inactive') rec.stop();
    },
  };
}

function newClientRef() {
  return window.crypto?.randomUUID?.() ?? `clip-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function useWhisperTranscription({ discussionId, getElapsedSeconds, onTranscript, onEmpty }) {
  const [micStatus, setMicStatus] = useState('unknown');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [level, setLevel] = useState(0);
  const recorderRef = useRef(null);
  const captions = useLiveCaptions();
  const pending = useRef(new Set());
  const turnRef = useRef(null); // { startedAt, startedAtSeconds, speech, lastVoice }
  const vadRef = useRef(null);
  const streamRef = useRef(null);
  const finishRef = useRef(null);
  const callbacks = useRef({ onTranscript, onEmpty, getElapsedSeconds });
  callbacks.current = { onTranscript, onEmpty, getElapsedSeconds };

  // Report the permission state on the setup screen.
  useEffect(() => {
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicStatus('unavailable');
      return undefined;
    }
    navigator.permissions
      ?.query({ name: 'microphone' })
      .then((result) => {
        if (cancelled) return;
        setMicStatus(result.state === 'granted' ? 'granted' : result.state === 'denied' ? 'denied' : 'prompt');
        result.onchange = () => setMicStatus(result.state === 'granted' ? 'granted' : result.state === 'denied' ? 'denied' : 'prompt');
      })
      .catch(() => setMicStatus('prompt'));
    return () => {
      cancelled = true;
    };
  }, []);

  const ensureStream = useCallback(async () => {
    if (streamRef.current?.active) return streamRef.current;
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = media;
      setMicStatus('granted');
      setError('');
      return media;
    } catch (err) {
      const denied = err?.name === 'NotAllowedError' || err?.name === 'SecurityError';
      setMicStatus(denied ? 'denied' : 'unavailable');
      setError(denied ? 'Microphone access was blocked. Allow it in the browser’s address bar to take part.' : 'No microphone was found.');
      return null;
    }
  }, []);

  const stopVad = useCallback(() => {
    if (vadRef.current) {
      cancelAnimationFrame(vadRef.current.frame);
      vadRef.current.ctx.close().catch(() => {});
      vadRef.current = null;
    }
    setLevel(0);
  }, []);

  const startVad = useCallback((media) => {
    stopVad();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(media).connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    let lastUi = 0;
    const tick = () => {
      analyser.getFloatTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
      const rms = Math.sqrt(sum / data.length);
      const now = performance.now();
      const turn = turnRef.current;
      if (turn) {
        if (rms > 0.02) {
          turn.speech = true;
          turn.lastVoice = now;
        }
        const silentFor = now - turn.lastVoice;
        if ((turn.speech && silentFor > SILENCE_AFTER_SPEECH_MS) || now - turn.startedAt > MAX_TURN_MS) {
          finishRef.current?.('auto'); // stops this loop
          return;
        }
      }
      if (now - lastUi > 80) {
        setLevel(Math.min(1, rms * 8));
        lastUi = now;
      }
      if (vadRef.current?.ctx === ctx) vadRef.current.frame = requestAnimationFrame(tick);
    };
    vadRef.current = { ctx, frame: requestAnimationFrame(tick) };
  }, [stopVad]);

  /** Mic on: start recording a contribution. Returns false if the mic is unavailable. */
  const startTurn = useCallback(async () => {
    if (turnRef.current) return true;
    const media = await ensureStream();
    if (!media) {
      setStatus('error');
      return false;
    }
    media.getAudioTracks().forEach((track) => {
      track.enabled = true;
    });
    const now = performance.now();
    turnRef.current = {
      startedAt: now,
      lastVoice: now,
      speech: false,
      startedAtSeconds: callbacks.current.getElapsedSeconds?.() ?? null,
    };
    setStatus('recording');
    setError('');
    captions.reset();
    captions.start();
    startVad(media);
    try {
      recorderRef.current = startRecorder(media);
    } catch {
      recorderRef.current = null;
    }
    if (!recorderRef.current) {
      turnRef.current = null;
      stopVad();
      captions.stop();
      setStatus('error');
      setError('This browser cannot record audio. Please use a recent Chrome, Edge or Firefox.');
      return false;
    }
    return true;
  }, [ensureStream, captions, startVad, stopVad]);

  /** Mic off: stop recording and send the clip to Whisper. */
  const finishTurn = useCallback(async () => {
    const turn = turnRef.current;
    if (!turn) return null;
    turnRef.current = null;
    stopVad();
    captions.stop();
    const liveCaption = captions.text;
    const blob = (await recorderRef.current?.stop()) ?? null;
    recorderRef.current = null;
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = false; // muted between contributions
    });
    if (!blob || blob.size < 1200) {
      setStatus('idle');
      callbacks.current.onEmpty?.('We didn’t hear anything — check your microphone and try again.');
      return null;
    }
    setStatus('transcribing');
    const job = submitUserTurn(discussionId, {
      blob,
      clientRef: newClientRef(),
      liveCaption,
      startedAtSeconds: turn.startedAtSeconds,
    })
      .then((result) => {
        if (result?.turn && !result.duplicate) callbacks.current.onTranscript?.(result.turn);
        else if (result?.empty) callbacks.current.onEmpty?.('We couldn’t make out any words in that recording. Please try again.');
        setStatus('idle');
        return result;
      })
      .catch((err) => {
        setStatus('error');
        setError(err.message || 'Your contribution could not be transcribed.');
        return null;
      })
      .finally(() => pending.current.delete(job));
    pending.current.add(job);
    return job;
  }, [discussionId, captions, stopVad]);
  finishRef.current = finishTurn;

  /** Waits for every contribution still being transcribed (used by End Discussion). */
  const flush = useCallback(async () => {
    if (turnRef.current) await finishTurn();
    await Promise.allSettled([...pending.current]);
  }, [finishTurn]);

  const release = useCallback(() => {
    turnRef.current = null;
    stopVad();
    captions.stop();
    recorderRef.current?.cancel();
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, [stopVad, captions]);

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (vadRef.current) {
        cancelAnimationFrame(vadRef.current.frame);
        vadRef.current.ctx.close().catch(() => {});
      }
    },
    [],
  );

  return {
    micStatus,
    status,
    error,
    level,
    livePreview: captions.text,
    previewSupported: captions.isSupported,
    isRecording: status === 'recording',
    requestMic: ensureStream,
    startTurn,
    finishTurn,
    flush,
    release,
  };
}
