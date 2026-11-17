/**
 * Viseme shapes and the lip-sync timeline.
 *
 * The backend (lip_sync_service.py) sends each spoken line as words with
 * viseme sequences, e.g. { text: 'people', start: 820, end: 1130,
 * visemes: [['PP', .8], ['I', 1.4], ['PP', .8], ['DD', .8]] }.
 * Word times come from Whisper word timestamps measured on the generated
 * audio (or are estimated from the audio length). For browser voices the
 * times are filled in live from the voice's word-boundary events.
 *
 * Each viseme is a mouth pose:
 *   open   jaw / lip opening       0 … 1
 *   wide   lip-corner stretch      -1 (narrow) … 1 (wide smile)
 *   round  lip rounding            0 … 1   (O, U, W, R, SH)
 *   lift   upper lip raise         0 … 1   (F / V: lower lip to teeth)
 */
export const VISEMES = {
  sil: { open: 0, wide: 0, round: 0, lift: 0 },
  PP: { open: 0, wide: -0.05, round: 0.1, lift: 0 },
  FF: { open: 0.1, wide: 0.1, round: 0, lift: 0.8 },
  TH: { open: 0.22, wide: 0.1, round: 0, lift: 0.2 },
  DD: { open: 0.3, wide: 0.1, round: 0, lift: 0.1 },
  kk: { open: 0.36, wide: 0.05, round: 0, lift: 0 },
  CH: { open: 0.26, wide: -0.2, round: 0.55, lift: 0.2 },
  SS: { open: 0.14, wide: 0.35, round: 0, lift: 0.15 },
  nn: { open: 0.22, wide: 0.1, round: 0, lift: 0 },
  RR: { open: 0.24, wide: -0.15, round: 0.5, lift: 0 },
  aa: { open: 0.95, wide: 0.15, round: 0, lift: 0.1 },
  E: { open: 0.58, wide: 0.45, round: 0, lift: 0.1 },
  I: { open: 0.38, wide: 0.55, round: 0, lift: 0.05 },
  O: { open: 0.72, wide: -0.3, round: 0.75, lift: 0 },
  U: { open: 0.34, wide: -0.4, round: 0.95, lift: 0 },
};

const SILENT = VISEMES.sil;

/** Spreads each timed word's visemes across its duration → [{ t0, t1, v }] (ms). */
export function buildCues(words) {
  const cues = [];
  for (const word of words) {
    if (word.start == null || word.end == null) continue;
    const span = Math.max(40, word.end - word.start);
    const total = word.visemes.reduce((sum, [, weight]) => sum + weight, 0) || 1;
    let t = word.start;
    for (const [v, weight] of word.visemes) {
      const d = (span * weight) / total;
      cues.push({ t0: t, t1: t + d, v });
      t += d;
    }
  }
  return cues;
}

function mix(a, b, k) {
  return {
    open: a.open + (b.open - a.open) * k,
    wide: a.wide + (b.wide - a.wide) * k,
    round: a.round + (b.round - a.round) * k,
    lift: a.lift + (b.lift - a.lift) * k,
  };
}

/**
 * The target mouth pose at time t (ms). Neighbouring visemes overlap
 * (co-articulation) so the mouth flows instead of snapping shape to shape.
 */
export function poseAt(cues, t, hint = { index: 0 }) {
  if (!cues.length) return SILENT;
  let i = Math.min(hint.index, cues.length - 1);
  if (cues[i].t0 > t) i = 0;
  while (i < cues.length - 1 && cues[i].t1 <= t) i += 1;
  hint.index = i;
  const cue = cues[i];
  if (t < cue.t0) {
    // gap between words: drift towards a relaxed, slightly open pose
    const prev = cues[i - 1];
    if (prev && cue.t0 - prev.t1 < 140) return mix(VISEMES[prev.v] ?? SILENT, VISEMES[cue.v] ?? SILENT, 0.5);
    return SILENT;
  }
  if (t > cue.t1) return SILENT;
  const pose = VISEMES[cue.v] ?? SILENT;
  const next = cues[i + 1];
  const k = (t - cue.t0) / Math.max(1, cue.t1 - cue.t0);
  if (next && next.t0 - cue.t1 < 60 && k > 0.6) {
    return mix(pose, VISEMES[next.v] ?? SILENT, ((k - 0.6) / 0.4) * 0.5);
  }
  return pose;
}

/** Rough speaking time for a word when no timing is known (browser voices). */
export function estimateWordMs(word, rate = 1) {
  const weight = word.visemes.reduce((sum, [, w]) => sum + w, 0);
  return (weight * 78 + 40) / rate;
}
