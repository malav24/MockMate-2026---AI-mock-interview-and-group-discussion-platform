import { useCallback, useEffect, useRef } from 'react';
import { AGENTS } from '../data/agentProfiles';
import { fetchTurnAudio } from '../services/discussionApi';
import { hasBrowserVoices, playAudio, speakBrowser, stopAll } from '../services/audioManager';
import { beginSpeech, endSpeech, updateSpeechWords } from '../services/talkingHeadService';
import { estimateWordMs } from '../talking-head/visemes';

/**
 * useAgentSpeech — speaks one agent turn and drives that agent's lip-sync.
 *
 *   1. server voice (Gemini TTS): the WAV is fetched (prefetched while the
 *      previous line plays), played through Web Audio, and the talking
 *      head follows the measured word timings plus the live audio level;
 *   2. browser voice: the line is spoken by speechSynthesis and word times
 *      are filled in from its word-boundary events as it speaks;
 *   3. no voice in this browser: the line is shown as a caption for as long
 *      as it would take to say, and the mouth follows estimated timing.
 *
 * Only one line plays at a time (see audioManager).
 */
const BROWSER_HINTS = {
  MOD: { pitch: 1.0, rate: 0.98 },
  AVA: { pitch: 1.08, rate: 1.0 },
  LEO: { pitch: 0.95, rate: 0.98 },
  MAX: { pitch: 0.82, rate: 1.05 },
};

function wordOffsets(text, words) {
  const lower = text.toLowerCase();
  let from = 0;
  return words.map((word) => {
    const index = lower.indexOf(word.text.toLowerCase(), from);
    if (index >= 0) from = index + word.text.length;
    return index >= 0 ? index : from;
  });
}

function estimateTimes(words, rate, offset = 0) {
  let t = offset;
  return words.map((word) => {
    const d = estimateWordMs(word, rate);
    const timed = { ...word, start: t, end: t + d * 0.9 };
    t += d;
    return timed;
  });
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function useAgentSpeech() {
  const audioCache = useRef(new Map());
  const activeRef = useRef(null); // { stop }

  const preload = useCallback((discussionTurn) => {
    const url = discussionTurn?.audio?.url;
    if (!url || audioCache.current.has(discussionTurn.id)) return;
    const promise = fetchTurnAudio(url).catch(() => null);
    audioCache.current.set(discussionTurn.id, promise);
  }, []);

  const stop = useCallback(() => {
    activeRef.current?.stop();
    activeRef.current = null;
    stopAll();
    endSpeech();
  }, []);

  /** Speaks the turn; resolves { mode, interrupted } when it ends. */
  const speak = useCallback(async (turn, { onStart } = {}) => {
    const speaker = turn.speaker;
    const words = turn.lipSync?.words ?? [];
    const hints = BROWSER_HINTS[speaker] ?? BROWSER_HINTS.MOD;
    const seated = Boolean(AGENTS[speaker]);

    // 1 — server voice
    if (turn.audio?.url) {
      if (!audioCache.current.has(turn.id)) preload(turn);
      const data = await audioCache.current.get(turn.id);
      audioCache.current.delete(turn.id);
      if (data) {
        try {
          const handle = await playAudio(data);
          activeRef.current = handle;
          beginSpeech({ speaker, mode: 'audio', words, getTime: handle.getTime, getLevel: handle.getLevel });
          onStart?.('audio');
          const reason = await handle.done;
          endSpeech(speaker);
          return { mode: 'audio', interrupted: reason === 'stopped' };
        } catch {
          /* could not decode or play — fall back to the browser voice */
        }
      }
    }

    // 2 — browser voice
    if (hasBrowserVoices()) {
      const live = words.map((w) => ({ ...w, start: undefined, end: undefined }));
      const offsets = wordOffsets(turn.text, live);
      let boundaries = 0;
      const handle = speakBrowser(turn.text, speaker, hints, (charIndex, t) => {
        boundaries += 1;
        let index = offsets.findIndex((o, i) => o <= charIndex && (offsets[i + 1] ?? Infinity) > charIndex);
        if (index < 0) index = 0;
        const word = live[index];
        word.start = t;
        word.end = t + estimateWordMs(word, hints.rate);
        if (index > 0 && live[index - 1].end > t - 15) live[index - 1].end = Math.max(live[index - 1].start ?? t, t - 15);
        updateSpeechWords(live);
      });
      activeRef.current = handle;
      beginSpeech({ speaker, mode: 'browser', words: [], getTime: handle.getTime });

      const startedInTime = await Promise.race([handle.started.then(() => true), wait(2500).then(() => false)]);
      if (startedInTime) {
        onStart?.('browser');
        // Some voices send no word events: use estimated timing instead.
        setTimeout(() => {
          if (boundaries === 0 && activeRef.current === handle) updateSpeechWords(estimateTimes(live, hints.rate));
        }, 700);
        const estimated = live.reduce((sum, w) => sum + estimateWordMs(w, hints.rate), 0);
        const reason = await Promise.race([handle.done, wait(estimated * 2.2 + 5000).then(() => 'timeout')]);
        endSpeech(speaker);
        if (reason === 'timeout') handle.stop();
        return { mode: 'browser', interrupted: reason === 'stopped' };
      }
      handle.stop();
    }

    // 3 — no voice available: captions at a natural speaking pace
    const timed = estimateTimes(words, 1, 150);
    const total = (timed.at(-1)?.end ?? 1500) + 400;
    const startedAt = performance.now();
    let cancelled = false;
    let resolveStop;
    const stopped = new Promise((resolve) => {
      resolveStop = resolve;
    });
    activeRef.current = {
      stop: () => {
        cancelled = true;
        resolveStop();
      },
    };
    beginSpeech({ speaker, mode: 'captions', words: seated ? timed : [], getTime: () => performance.now() - startedAt });
    onStart?.('captions');
    await Promise.race([wait(total), stopped]);
    endSpeech(speaker);
    return { mode: 'captions', interrupted: cancelled };
  }, [preload]);

  useEffect(() => () => stop(), [stop]);

  return { speak, stop, preload };
}
