import { useRef } from 'react';
import { mouthTarget } from '../services/talkingHeadService';

/**
 * useLipSync — per-frame mouth pose for one participant.
 *
 * The viseme timeline decides the mouth SHAPE (open, wide, round, lift);
 * when the voice is played through Web Audio, the live audio level scales
 * the jaw so the mouth follows the sound that is actually playing (and
 * closes in pauses). Poses are smoothed with frame-rate independent
 * easing, so the mouth glides between shapes instead of flapping.
 *
 * @returns {(dt:number) => {open, wide, round, lift, speaking, level}}
 */
export function useLipSync(agentId) {
  const state = useRef({ open: 0, wide: 0, round: 0, lift: 0, level: 0, quietFor: 0 });

  return (dt) => {
    const s = state.current;
    const target = mouthTarget(agentId);
    let open = 0;
    let wide = 0;
    let round = 0;
    let lift = 0;
    let level = 0;

    if (target) {
      ({ open, wide, round, lift } = target);
      if (target.level != null) {
        level = target.level;
        s.quietFor = level < 0.035 ? s.quietFor + dt : 0;
        const gain = Math.min(1.15, 0.3 + level * 2.4);
        open *= s.quietFor > 0.09 ? 0.15 : gain;
      } else {
        // no audio level (browser voice): natural variation in emphasis
        level = open * 0.6;
      }
    }

    const fast = 1 - Math.exp(-dt * 24);
    const slow = 1 - Math.exp(-dt * 14);
    s.open += (open - s.open) * fast;
    s.wide += (wide - s.wide) * slow;
    s.round += (round - s.round) * slow;
    s.lift += (lift - s.lift) * slow;
    s.level += (level - s.level) * slow;
    return { open: s.open, wide: s.wide, round: s.round, lift: s.lift, level: s.level, speaking: Boolean(target) };
  };
}
