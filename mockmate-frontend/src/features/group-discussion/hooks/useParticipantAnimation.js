import { useRef } from 'react';
import { AGENTS } from '../data/agentProfiles';
import { currentSpeaker } from '../services/talkingHeadService';

/**
 * useParticipantAnimation — idle, listening and speaking body language for
 * one photographic participant, written straight into its shader uniforms.
 *
 *   blinking   every 2.5–6 s (sometimes a double blink), ~160 ms each
 *   breathing  slow rise and fall of the torso
 *   idle       tiny, slow head sway — never frozen, never busy
 *   listening  head turns slightly towards whoever is talking; an
 *              occasional small nod
 *   speaking   head and brows move with the emphasis of the voice
 *
 * Each agent has its own random phase, so the three never move in sync.
 */
function seeded(id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return h / 9973;
}

export function useParticipantAnimation(agentId) {
  const phase = seeded(agentId) * Math.PI * 2;
  const st = useRef({
    t: phase * 3,
    nextBlink: 1 + seeded(agentId) * 3,
    blinkT: -1,
    doubleBlink: false,
    nod: 0,
    nextNod: 4 + seeded(agentId + 'n') * 5,
    turn: 0,
    tilt: 0,
    lift: 0,
    brow: 0,
  });

  /** Updates the uniforms for one frame. `mouth` comes from useLipSync. */
  return (uniforms, dt, mouth) => {
    const s = st.current;
    s.t += dt;
    const rig = AGENTS[agentId].rig;
    const speaker = currentSpeaker();
    const listening = speaker && speaker !== agentId;

    // ---- blinking
    s.nextBlink -= dt;
    if (s.nextBlink <= 0 && s.blinkT < 0) {
      s.blinkT = 0;
      s.doubleBlink = Math.random() < 0.18;
      s.nextBlink = 2.5 + Math.random() * 3.5;
    }
    let blink = 0;
    if (s.blinkT >= 0) {
      s.blinkT += dt;
      const d = 0.16;
      const k = s.blinkT / d;
      blink = k < 0.4 ? k / 0.4 : Math.max(0, 1 - (k - 0.4) / 0.6);
      if (s.blinkT >= d) {
        if (s.doubleBlink) {
          s.doubleBlink = false;
          s.blinkT = -1;
          s.nextBlink = 0.12;
        } else {
          s.blinkT = -1;
        }
      }
    }
    uniforms.uBlink.value.set(blink, blink);

    // ---- listening: look towards the speaker, occasional nod
    let turnTarget = 0;
    if (listening && AGENTS[speaker]) {
      turnTarget = Math.sign(AGENTS[speaker].seat.x - AGENTS[agentId].seat.x) * 2.6;
    }
    s.turn += (turnTarget - s.turn) * (1 - Math.exp(-dt * 2.2));
    if (listening) {
      s.nextNod -= dt;
      if (s.nextNod <= 0) {
        s.nod = 1;
        s.nextNod = 4 + Math.random() * 6;
      }
    }
    s.nod = Math.max(0, s.nod - dt * 1.4);
    const nodY = Math.sin((1 - s.nod) * Math.PI) * (s.nod > 0 ? 2.2 : 0);

    // ---- speaking emphasis
    const emphasis = mouth.speaking ? mouth.level : 0;
    s.lift += (emphasis - s.lift) * (1 - Math.exp(-dt * 6));
    const browTarget = mouth.speaking ? Math.max(0, emphasis - 0.35) * 5 : 0;
    s.brow += (browTarget - s.brow) * (1 - Math.exp(-dt * 8));

    // ---- head
    const sway = Math.sin(s.t * 0.55 + phase) * 0.9 + Math.sin(s.t * 1.13 + phase * 2) * 0.45;
    const tiltIdle = Math.sin(s.t * 0.37 + phase) * 0.006 + Math.sin(s.t * 0.91) * 0.003;
    const speakTilt = mouth.speaking ? Math.sin(s.t * 2.1 + phase) * 0.006 * (0.4 + s.lift) : 0;
    uniforms.uHead.value.z = tiltIdle + speakTilt + (listening ? s.turn * 0.0018 : 0);
    uniforms.uHeadOffset.value.set(
      sway + s.turn,
      Math.sin(s.t * 0.8 + phase) * 0.6 + nodY + s.lift * 2.2 * Math.sin(s.t * 6.5 + phase),
    );
    uniforms.uBrow.value.w = s.brow;

    // ---- breathing
    uniforms.uBreath.value = Math.sin(s.t * 1.45 + phase) * 0.0035;

    // ---- mouth
    const G = rig.mouth.lowerInner - rig.mouth.upperInner;
    const up = Math.max(-G / 2, rig.restUp + mouth.open * rig.openUp + mouth.lift * 1.8);
    const down = Math.max(-G / 2, rig.restDown + mouth.open * rig.openDown);
    uniforms.uMouthPose.value.set(up, down, mouth.wide, mouth.round);
  };
}
