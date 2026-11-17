import { useCallback, useEffect, useRef } from 'react';

/**
 * useAnswerRecorder — records one spoken answer from the session's
 * microphone (WebRTC MediaStream) with the browser's MediaRecorder.
 *
 * Each answer becomes one compressed audio clip (WebM/Opus where
 * supported). The interview page sends it to the speech service, where it
 * is transcribed (Whisper, with Google Speech-to-Text as fallback) and
 * analysed for pace, clarity and filler words.
 *
 * Only the audio tracks are recorded — never video.
 *
 * @param {MediaStream|null} stream  the camera + microphone stream
 * @returns {{ start, pause, resume, stop, cancel, isSupported }}
 *   stop() resolves with the recorded Blob (or null if nothing was recorded)
 */

const PREFERRED_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined') return null;
  return PREFERRED_TYPES.find((type) => MediaRecorder.isTypeSupported?.(type)) ?? '';
}

export function useAnswerRecorder(stream) {
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const isSupported = typeof MediaRecorder !== 'undefined';

  const cancel = useCallback(() => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    chunksRef.current = [];
    if (recorder && recorder.state !== 'inactive') {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.stop();
    }
  }, []);

  const start = useCallback(() => {
    cancel();
    const audioTracks = stream?.getAudioTracks() ?? [];
    if (!isSupported || audioTracks.length === 0) return;
    try {
      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(new MediaStream(audioTracks), mimeType ? { mimeType } : undefined);
      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunksRef.current.push(event.data);
      };
      recorder.start(1000); // collect in 1-second chunks
      recorderRef.current = recorder;
    } catch {
      recorderRef.current = null; // recording unavailable — the session still works
    }
  }, [stream, isSupported, cancel]);

  const pause = useCallback(() => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.pause();
  }, []);

  const resume = useCallback(() => {
    if (recorderRef.current?.state === 'paused') recorderRef.current.resume();
  }, []);

  const stop = useCallback(
    () =>
      new Promise((resolve) => {
        const recorder = recorderRef.current;
        if (!recorder || recorder.state === 'inactive') {
          resolve(null);
          return;
        }
        recorder.onstop = () => {
          const blob = chunksRef.current.length ? new Blob(chunksRef.current, { type: recorder.mimeType }) : null;
          chunksRef.current = [];
          recorderRef.current = null;
          resolve(blob);
        };
        recorder.stop();
      }),
    [],
  );

  // Never leave a recorder running when the page closes.
  useEffect(() => cancel, [cancel]);

  return { start, pause, resume, stop, cancel, isSupported };
}
