import { Suspense, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { AGENT_IDS, AGENTS } from '../data/agentProfiles';
import TalkingParticipant from '../components/TalkingParticipant';
import ParticipantStatus from '../components/ParticipantStatus';
import ConferenceTable, { TABLE } from './ConferenceTable';
import SceneLighting from './SceneLighting';
import CameraController from './CameraController';

/**
 * The 3D discussion room: the wooden conference table (Three.js), the
 * three photographic participants seated behind it, their name chips and
 * the camera.
 *
 * Entrance order: the table rises into view, then AVA, LEO and MAX appear
 * one after another, then their names.
 *
 * @param {string|null} speakerId  who is speaking (for the name chips)
 * @param {boolean} compact        smaller chips (normal layout)
 */
const SEAT_Z = TABLE.centerZ - TABLE.b + 0.32;

export default function DiscussionScene({ speakerId, compact = false, onReady }) {
  const [labelsVisible, setLabelsVisible] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setLabelsVisible(true), 2600);
    return () => clearTimeout(id);
  }, []);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 30, near: 0.1, far: 40, position: [0, 2.4, 8] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        onReady?.();
      }}
    >
      <SceneLighting />
      <CameraController />
      <Suspense fallback={null}>
        <ConferenceTable seats={AGENT_IDS.map((id) => AGENTS[id].seat.x)} seatZ={SEAT_Z} />
        {AGENT_IDS.map((id, index) => (
          <TalkingParticipant
            key={id}
            agentId={id}
            height={1.12}
            baseY={TABLE.y}
            z={SEAT_Z}
            revealDelay={1.0 + index * 0.35}
          />
        ))}
        {AGENT_IDS.map((id) => (
          <ParticipantStatus
            key={id}
            agentId={id}
            position={[AGENTS[id].seat.x, TABLE.y - 0.02, SEAT_Z + 0.42]}
            isSpeaking={speakerId === id}
            visible={labelsVisible}
            compact={compact}
          />
        ))}
      </Suspense>
    </Canvas>
  );
}
