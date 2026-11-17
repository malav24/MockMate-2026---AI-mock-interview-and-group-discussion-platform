import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

/**
 * NavbarEmblemScene — the tiny 3D brand emblem beside the MockMate logo:
 * a microphone with a speech waveform, i.e. "your voice, being practised".
 *
 * The waveform idles gently and becomes livelier while the brand area is
 * hovered (isActive). With reduced motion it renders one still frame.
 */

const BAR_COUNT = 7;

function Emblem({ isActive, isAnimated }) {
  const groupRef = useRef(null);
  const barRefs = useRef([]);
  const energyRef = useRef(0.3);

  useFrame(({ clock }) => {
    const time = isAnimated ? clock.elapsedTime : 1;
    // Ease the waveform energy towards its target (livelier on hover).
    energyRef.current = THREE.MathUtils.lerp(energyRef.current, isActive ? 1 : 0.35, 0.08);
    barRefs.current.forEach((bar, index) => {
      if (!bar) return;
      const centreWeight = 1 - Math.abs(index - (BAR_COUNT - 1) / 2) / BAR_COUNT; // taller in the middle
      const wave = 0.5 + 0.5 * Math.sin(time * 7 + index * 0.9);
      bar.scale.y = 0.35 + wave * centreWeight * energyRef.current * 2.2;
    });
    if (isAnimated) groupRef.current.rotation.y = Math.sin(time * 0.8) * 0.35;
  });

  return (
    <group ref={groupRef} scale={1.55}>
      {/* microphone */}
      <group position={[-0.62, 0, 0]}>
        <mesh position={[0, 0.12, 0]}>
          <capsuleGeometry args={[0.17, 0.26, 8, 16]} />
          <meshStandardMaterial color="#ffffff" roughness={0.25} metalness={0.15} />
        </mesh>
        <mesh position={[0, 0.12, 0]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.175, 0.03, 8, 28]} />
          <meshStandardMaterial color="#087f91" />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <torusGeometry args={[0.26, 0.03, 8, 24, Math.PI]} />
          <meshStandardMaterial color="#35c6d6" />
        </mesh>
        <mesh position={[0, -0.3, 0]}>
          <cylinderGeometry args={[0.028, 0.028, 0.3, 8]} />
          <meshStandardMaterial color="#35c6d6" />
        </mesh>
      </group>

      {/* speech waveform */}
      {Array.from({ length: BAR_COUNT }, (_, index) => (
        <RoundedBox
          key={index}
          args={[0.075, 0.3, 0.075]}
          radius={0.035}
          position={[-0.2 + index * 0.15, 0, 0]}
          ref={(element) => {
            barRefs.current[index] = element;
          }}
        >
          <meshStandardMaterial color={index % 2 === 0 ? '#087f91' : '#35c6d6'} roughness={0.35} />
        </RoundedBox>
      ))}
    </group>
  );
}

export default function NavbarEmblemScene({ isActive = false, reducedMotion = false }) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0.05, 0, 3], fov: 30 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      frameloop={reducedMotion ? 'demand' : 'always'}
      style={{ pointerEvents: 'none' }}
    >
      <ambientLight intensity={1} />
      <directionalLight position={[2, 3, 4]} intensity={1.6} />
      <Emblem isActive={isActive} isAnimated={!reducedMotion} />
    </Canvas>
  );
}
