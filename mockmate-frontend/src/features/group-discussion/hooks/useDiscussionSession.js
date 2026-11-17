import { useCallback, useEffect, useRef, useState } from 'react';
import { completeDiscussion, getNextTurn, markTurnStarted, startDiscussion } from '../services/discussionApi';
import { stopAll, unlockAudio } from '../services/audioManager';
import { endSpeech } from '../services/talkingHeadService';
import { useAgentSpeech } from './useAgentSpeech';
import { useWhisperTranscription } from './useWhisperTranscription';

/**
 * useDiscussionSession — runs one group discussion from start to summary.
 *
 * The conversation loop (only ever one voice at a time):
 *   1. ask the server for the next agent turn (MOD's orchestrator decides
 *      who speaks and the agent generates its line, voice and lip-sync);
 *   2. mark it as started and add it to the transcript;
 *   3. prefetch the following turn while this one is spoken;
 *   4. speak it; pause briefly; repeat.
 * When the student turns the mic on, the current agent stops speaking,
 * the loop waits for the contribution to be transcribed by Whisper, and
 * the next agent responds to it. The timer keeps running throughout and is
 * independent of the layout (full screen or normal).
 *
 * phase: 'setup' | 'starting' | 'live' | 'ending' | 'summary' | 'error'
 */
const NATURAL_PAUSE_MS = [380, 760];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function useDiscussionSession() {
  const [phase, setPhase] = useState('setup');
  const [session, setSession] = useState(null);
  const [transcript, setTranscript] = useState([]);
  const [speakerId, setSpeakerId] = useState(null);
  const [currentLine, setCurrentLine] = useState(null); // { speaker, text, kind }
  const [voiceMode, setVoiceMode] = useState(null); // audio | browser | captions
  const [remaining, setRemaining] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [isThinking, setIsThinking] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);

  const speech = useAgentSpeech();
  const runningRef = useRef(false);
  const userTurnRef = useRef(false); // the student holds the floor
  const wakeRef = useRef(null);
  const startedAtRef = useRef(0);
  const sessionRef = useRef(null);
  const prefetchRef = useRef(null);
  const endingRef = useRef(false);

  const getElapsedSeconds = useCallback(
    () => (startedAtRef.current ? (performance.now() - startedAtRef.current) / 1000 : 0),
    [],
  );
  const getRemainingSeconds = useCallback(
    () => Math.round((sessionRef.current?.durationSeconds ?? 0) - getElapsedSeconds()),
    [getElapsedSeconds],
  );

  const addEntry = useCallback((turn) => {
    setTranscript((list) => (list.some((t) => t.id === turn.id) ? list : [...list, turn]));
  }, []);

  const wake = () => {
    wakeRef.current?.();
    wakeRef.current = null;
  };

  const mic = useWhisperTranscription({
    discussionId: session?.discussionId,
    getElapsedSeconds,
    onTranscript: (turn) => {
      addEntry(turn);
      userTurnRef.current = false;
      prefetchRef.current = null; // the server discarded it; agents now respond to the student
      wake();
    },
    onEmpty: (message) => {
      setNotice(message);
      userTurnRef.current = false;
      wake();
    },
  });

  // ------------------------------------------------------------------ timer

  useEffect(() => {
    if (phase !== 'live' && phase !== 'ending') return undefined;
    const id = setInterval(() => {
      setElapsed(Math.floor(getElapsedSeconds()));
      setRemaining(Math.max(0, getRemainingSeconds()));
    }, 250);
    return () => clearInterval(id);
  }, [phase, getElapsedSeconds, getRemainingSeconds]);

  // ------------------------------------------------------------------ end

  const finish = useCallback(async (endedBy = 'user') => {
    if (endingRef.current || !sessionRef.current) return;
    endingRef.current = true;
    runningRef.current = false;
    setPhase('ending');
    speech.stop();
    stopAll();
    endSpeech();
    setSpeakerId(null);
    setCurrentLine(null);
    wake();
    try {
      await mic.flush(); // finish pending transcriptions safely
    } catch {
      /* already reported */
    }
    mic.release();
    try {
      const result = await completeDiscussion(sessionRef.current.discussionId, {
        elapsedSeconds: Math.round(getElapsedSeconds()),
        endedBy,
      });
      setSummary(result);
      setPhase('summary');
    } catch (err) {
      setError(err.message || 'The discussion could not be saved.');
      setPhase('error');
    }
  }, [speech, mic, getElapsedSeconds]);

  // ------------------------------------------------------------------ the loop

  const fetchNext = useCallback(() => {
    const id = sessionRef.current.discussionId;
    return getNextTurn(id, Math.max(0, getRemainingSeconds()));
  }, [getRemainingSeconds]);

  const runLoop = useCallback(async () => {
    while (runningRef.current) {
      if (userTurnRef.current) {
        await new Promise((resolve) => {
          wakeRef.current = resolve;
        });
        continue;
      }
      if (getRemainingSeconds() < -25) {
        finish('timer'); // safety net if the closing turn could not be produced
        return;
      }

      let response;
      try {
        setIsThinking(!prefetchRef.current);
        response = await (prefetchRef.current ?? fetchNext());
      } catch (err) {
        prefetchRef.current = null;
        setNotice(err.message || 'The discussion paused — retrying…');
        await sleep(2500);
        continue;
      } finally {
        setIsThinking(false);
      }
      prefetchRef.current = null;
      if (!runningRef.current) return;
      if (userTurnRef.current) continue; // the student took the floor while we waited
      if (response.ended) {
        finish('timer');
        return;
      }

      const turn = response.turn;
      speech.preload(turn);
      try {
        await markTurnStarted(sessionRef.current.discussionId, turn.id);
      } catch {
        /* the turn is still spoken; the server keeps it pending */
      }
      if (!runningRef.current) return;
      if (turn.kind !== 'conclusion') {
        prefetchRef.current = fetchNext();
        prefetchRef.current.then((next) => next?.turn && speech.preload(next.turn)).catch(() => {});
      }
      addEntry({ ...turn, offsetSeconds: getElapsedSeconds() });
      setSpeakerId(turn.speaker);
      setCurrentLine({ speaker: turn.speaker, text: turn.text, kind: turn.kind });
      setNotice('');
      await speech.speak(turn, { onStart: setVoiceMode });
      setSpeakerId(null);
      if (!runningRef.current) return;
      if (!userTurnRef.current) await sleep(NATURAL_PAUSE_MS[0] + Math.random() * (NATURAL_PAUSE_MS[1] - NATURAL_PAUSE_MS[0]));
    }
  }, [addEntry, fetchNext, finish, getElapsedSeconds, getRemainingSeconds, speech]);

  // ------------------------------------------------------------------ start

  const start = useCallback(async (options) => {
    setError('');
    setPhase('starting');
    await unlockAudio();
    try {
      const created = await startDiscussion(options);
      sessionRef.current = created;
      setSession(created);
      setTranscript([]);
      setRemaining(created.durationSeconds);
      return created;
    } catch (err) {
      setError(err.message || 'The discussion could not be started.');
      setPhase('setup');
      return null;
    }
  }, []);

  /** Called when the entrance animation has finished: MOD opens, the timer starts. */
  const begin = useCallback(() => {
    if (!sessionRef.current || runningRef.current) return;
    startedAtRef.current = performance.now();
    runningRef.current = true;
    endingRef.current = false;
    setPhase('live');
    runLoop();
  }, [runLoop]);

  // ------------------------------------------------------------------ the student's mic

  const toggleMic = useCallback(async () => {
    if (phase !== 'live') return;
    if (mic.isRecording) {
      await mic.finishTurn();
      return;
    }
    if (mic.status === 'transcribing') return;
    userTurnRef.current = true;
    speech.stop(); // the agent yields the floor
    setSpeakerId(null);
    setCurrentLine(null);
    setNotice('');
    const ok = await mic.startTurn();
    if (!ok) {
      userTurnRef.current = false;
      wake();
    }
  }, [phase, mic, speech]);

  // Never leave audio, the mic or the loop running when the page closes.
  useEffect(
    () => () => {
      runningRef.current = false;
      stopAll();
      endSpeech();
    },
    [],
  );

  return {
    phase,
    session,
    transcript,
    speakerId,
    currentLine,
    voiceMode,
    remaining,
    elapsed,
    isThinking,
    notice,
    error,
    summary,
    mic,
    start,
    begin,
    toggleMic,
    finish,
    dismissNotice: () => setNotice(''),
  };
}
