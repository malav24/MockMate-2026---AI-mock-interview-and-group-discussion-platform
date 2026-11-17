import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { AGENTS } from '../data/agentProfiles';
import { currentSpeaker } from '../services/talkingHeadService';

/**
 * Conference-room camera.
 *
 *   entrance   a slow dolly in from further back and higher up
 *   framing    distance is computed from the viewport's aspect ratio so all
 *              three participants and the curved table edge always fit —
 *              faces are never cropped on narrow screens
 *   life       a barely noticeable drift, and a gentle lean towards the
 *              participant who is speaking
 */
const LOOK = new THREE.Vector3(0, 1.16, -0.7);
const HALF_SPAN = 2.45; // half-width that must stay visible at the seats

export default function CameraController({ revealed = true }) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const t = useRef(0);
  const intro = useRef(0);
  const lean = useRef(0);
  const look = useRef(LOOK.clone());

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    t.current += dt;
    if (revealed) intro.current = Math.min(1, intro.current + Math.min(delta, 0.25) / 2.4);
    const e = 1 - Math.pow(1 - intro.current, 3);

    const aspect = size.width / Math.max(1, size.height);
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hTan = Math.tan(vfov / 2) * aspect;
    const fitDistance = HALF_SPAN / hTan;
    const distance = THREE.MathUtils.clamp(fitDistance, 3.9, 9) + (1 - e) * 2.2;

    const speaker = currentSpeaker();
    const target = speaker && AGENTS[speaker] ? AGENTS[speaker].seat.x * 0.06 : 0;
    lean.current += (target - lean.current) * (1 - Math.exp(-dt * 1.2));

    const driftX = Math.sin(t.current * 0.21) * 0.035;
    const driftY = Math.sin(t.current * 0.17 + 1) * 0.02;
    camera.position.set(lean.current + driftX, 2.0 + (1 - e) * 0.7 + driftY, LOOK.z + distance);
    look.current.set(LOOK.x + lean.current * 0.6, LOOK.y, LOOK.z);
    camera.lookAt(look.current);
  });

  return null;
}
