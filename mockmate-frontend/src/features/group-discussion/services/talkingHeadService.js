import { buildCues, poseAt, VISEMES } from '../talking-head/visemes';

/**
 * Talking-head service — the single "speech clock" shared by the audio
 * player and the three animated participants.
 *
 * Only one line is ever playing, so there is exactly one clock. The
 * participant whose id matches `speaker` animates its mouth from the
 * clock; the other two stay in their listening state.
 *
 *   mode 'audio'    server voice (Gemini TTS) played through Web Audio:
 *                   time = audio playback time, level = live audio level
 *   mode 'browser'  the browser's own voice: word times come from its
 *                   word-boundary events; no audio level is available
 *   mode 'captions' no voice available in this browser: the line is shown
 *                   as captions and the mouth follows estimated timing
 */
const clock = {
  speaker: null,
  mode: null,
  cues: [],
  hint: { index: 0 },
  getTime: () => 0,
  getLevel: null,
  version: 0,
};

export function beginSpeech({ speaker, mode, words, getTime, getLevel = null }) {
  clock.speaker = speaker;
  clock.mode = mode;
  clock.cues = buildCues(words ?? []);
  clock.hint = { index: 0 };
  clock.getTime = getTime;
  clock.getLevel = getLevel;
  clock.version += 1;
}

/** Browser voices: word times arrive while the line is spoken. */
export function updateSpeechWords(words) {
  clock.cues = buildCues(words);
}

export function endSpeech(speaker) {
  if (speaker && clock.speaker !== speaker) return;
  clock.speaker = null;
  clock.mode = null;
  clock.cues = [];
  clock.getLevel = null;
  clock.version += 1;
}

export function currentSpeaker() {
  return clock.speaker;
}

/**
 * The mouth target for one participant this frame, or null if it is not
 * the one speaking. `level` is the live audio level (0–1) when available.
 */
export function mouthTarget(agentId) {
  if (clock.speaker !== agentId) return null;
  const t = clock.getTime();
  const pose = poseAt(clock.cues, t, clock.hint);
  const level = clock.getLevel ? clock.getLevel() : null;
  return { ...pose, level };
}

export const REST_POSE = VISEMES.sil;
