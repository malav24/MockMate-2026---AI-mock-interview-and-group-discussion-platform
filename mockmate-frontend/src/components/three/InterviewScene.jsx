import { useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, ContactShadows, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import StudioLighting from './StudioLighting';
import InterviewSceneFallback from './InterviewSceneFallback';
import styles from './InterviewScene.module.css';

/**
 * InterviewScene — MockMate's "Virtual Interview Workspace" (landing hero).
 *
 * A custom low-poly 3D illustration built entirely from simple geometry
 * (boxes, capsules, cylinders, planes) — no model files to download:
 *
 *   Desk ............ white desk with a small plant
 *   Laptop .......... screen shows a minimal interview UI (interviewer tile,
 *                     question card, transcript lines, pulsing REC dot)
 *   Candidate ....... a professional in a teal blazer, seen over the shoulder,
 *                     gently breathing and typing
 *   Microphone ...... desk mic beside the laptop
 *   Briefcase ....... on the floor beside the chair
 *   Floating UI ..... resume/CV, interview-question bubble, job-offer card and
 *                     career-progress chart, each floating at its own pace
 *
 * Interaction: the whole workspace sways slowly and turns gently towards the
 * mouse pointer anywhere on the page. The canvas itself never takes clicks.
 *
 * Props:
 *   reducedMotion  render one still frame (accessibility)
 *   isPaused       stop rendering while scrolled out of view
 */

/* ------------------------------------------------------------------
 * Palette — MockMate brand colours (see styles/tokens.css)
 * ------------------------------------------------------------------ */
const COLORS = {
  white: '#ffffff',
  paper: '#fbfeff',
  ice: '#e9f5fd',
  iceDeep: '#d9ecf6',
  border: '#c9dde8',
  turquoise: '#35c6d6',
  teal: '#087f91',
  tealDeep: '#0b5566',
  secondary: '#16bfae',
  sky: '#5fb8f0',
  skySoft: '#e3f1fc',
  aqua: '#d9f4f7',
  navy: '#123e55',
  line: '#daeaf3',
  skin: '#e2a77f',
  hair: '#2b2f3a',
  record: '#e0625a',
};

/* Small material helpers keep the JSX below readable. */
const Matte = ({ color, roughness = 0.55 }) => <meshStandardMaterial color={color} roughness={roughness} />;
const Glossy = ({ color }) => <meshStandardMaterial color={color} roughness={0.25} metalness={0.25} />;

/** A flat rectangle drawn slightly in front of a surface (for UI details). */
function Flat({ size, position, color, z = 0.002, basic = false }) {
  return (
    <mesh position={[position[0], position[1], z]}>
      <planeGeometry args={size} />
      {basic ? <meshBasicMaterial color={color} toneMapped={false} /> : <Matte color={color} roughness={0.7} />}
    </mesh>
  );
}

/* ==================================================================
 * 1. DESK (+ plant)
 * ================================================================== */
function Desk() {
  return (
    <group>
      {/* Desk top and two slab legs */}
      <RoundedBox args={[2.1, 0.06, 0.95]} radius={0.025} smoothness={4} position={[0, 0.74, 0]}>
        <Matte color={COLORS.white} roughness={0.35} />
      </RoundedBox>
      {[-0.98, 0.98].map((x) => (
        <RoundedBox key={x} args={[0.05, 0.71, 0.85]} radius={0.015} position={[x, 0.355, 0]}>
          <Matte color={COLORS.ice} />
        </RoundedBox>
      ))}
      <RoundedBox args={[1.9, 0.28, 0.03]} radius={0.01} position={[0, 0.56, -0.4]}>
        <Matte color={COLORS.iceDeep} />
      </RoundedBox>

      {/* Small desk plant */}
      <group position={[-0.8, 0.77, -0.25]}>
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.07, 0.055, 0.12, 20]} />
          <Matte color={COLORS.white} roughness={0.3} />
        </mesh>
        {[0, 1.25, 2.5, 3.75, 5].map((angle) => (
          <mesh
            key={angle}
            position={[Math.cos(angle) * 0.035, 0.2, Math.sin(angle) * 0.035]}
            rotation={[Math.sin(angle) * 0.45, 0, -Math.cos(angle) * 0.45]}
            scale={[0.035, 0.12, 0.035]}
          >
            <sphereGeometry args={[1, 12, 12]} />
            <Matte color={COLORS.secondary} roughness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ==================================================================
 * 2. LAPTOP with a minimal interview interface on screen
 * ================================================================== */
function InterviewScreenUI({ recordDotRef }) {
  return (
    <group>
      <Flat size={[0.76, 0.46]} position={[0, 0]} color="#f7fcff" basic z={0.001} />
      {/* App bar */}
      <Flat size={[0.76, 0.05]} position={[0, 0.205]} color={COLORS.teal} basic />
      {/* Interviewer video tile */}
      <Flat size={[0.36, 0.27]} position={[-0.17, 0.03]} color={COLORS.aqua} basic />
      <mesh position={[-0.17, 0.085, 0.003]}>
        <circleGeometry args={[0.045, 24]} />
        <meshBasicMaterial color={COLORS.teal} toneMapped={false} />
      </mesh>
      <mesh position={[-0.17, -0.07, 0.003]}>
        <circleGeometry args={[0.085, 24, 0, Math.PI]} />
        <meshBasicMaterial color={COLORS.teal} toneMapped={false} />
      </mesh>
      <Flat size={[0.14, 0.018]} position={[-0.25, -0.135]} color={COLORS.border} basic />
      {/* Question card */}
      <Flat size={[0.32, 0.11]} position={[0.19, 0.11]} color={COLORS.skySoft} basic />
      <Flat size={[0.24, 0.018]} position={[0.16, 0.13]} color={COLORS.teal} basic z={0.003} />
      <Flat size={[0.17, 0.018]} position={[0.125, 0.095]} color={COLORS.sky} basic z={0.003} />
      {/* Transcript lines */}
      {[0.3, 0.26, 0.22].map((width, index) => (
        <Flat key={width} size={[width, 0.016]} position={[0.04 + width / 2, -0.005 - index * 0.04]} color={COLORS.line} basic />
      ))}
      {/* Controls: pulsing REC dot, mic, end */}
      <mesh ref={recordDotRef} position={[-0.05, -0.18, 0.003]}>
        <circleGeometry args={[0.02, 20]} />
        <meshBasicMaterial color={COLORS.record} transparent toneMapped={false} />
      </mesh>
      <mesh position={[0.02, -0.18, 0.003]}>
        <circleGeometry args={[0.02, 20]} />
        <meshBasicMaterial color={COLORS.teal} toneMapped={false} />
      </mesh>
      <mesh position={[0.09, -0.18, 0.003]}>
        <circleGeometry args={[0.02, 20]} />
        <meshBasicMaterial color={COLORS.border} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Laptop({ isAnimated }) {
  const recordDotRef = useRef(null);

  // The REC dot gently pulses, like a live recording.
  useFrame(({ clock }) => {
    if (!isAnimated || !recordDotRef.current) return;
    recordDotRef.current.material.opacity = 0.5 + 0.5 * Math.abs(Math.sin(clock.elapsedTime * 2.2));
  });

  return (
    <group position={[0.12, 0.77, 0.02]}>
      {/* Base, keyboard and trackpad */}
      <RoundedBox args={[0.82, 0.03, 0.54]} radius={0.012} position={[0, 0.015, 0]}>
        <Glossy color="#dfeef6" />
      </RoundedBox>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.031, -0.04]}>
        <planeGeometry args={[0.7, 0.26]} />
        <Matte color={COLORS.border} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.031, 0.17]}>
        <planeGeometry args={[0.24, 0.12]} />
        <Matte color="#d2e5ee" />
      </mesh>
      {/* Lid, hinged at the back edge and tilted slightly back */}
      <group position={[0, 0.03, -0.26]} rotation={[-0.22, 0, 0]}>
        <RoundedBox args={[0.82, 0.52, 0.022]} radius={0.012} position={[0, 0.26, 0]}>
          <Glossy color="#dfeef6" />
        </RoundedBox>
        <group position={[0, 0.26, 0.0125]}>
          <InterviewScreenUI recordDotRef={recordDotRef} />
        </group>
      </group>
    </group>
  );
}

/* ==================================================================
 * 3. MICROPHONE and BRIEFCASE
 * ================================================================== */
function Microphone() {
  return (
    <group position={[0.72, 0.77, 0.14]} rotation={[0, -0.4, 0]}>
      <mesh position={[0, 0.01, 0]}>
        <cylinderGeometry args={[0.07, 0.08, 0.02, 24]} />
        <Glossy color={COLORS.navy} />
      </mesh>
      <group rotation={[0.25, 0, 0]}>
        <mesh position={[0, 0.11, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 0.2, 10]} />
          <Glossy color={COLORS.navy} />
        </mesh>
        <group position={[0, 0.25, 0]}>
          <mesh>
            <capsuleGeometry args={[0.042, 0.06, 8, 16]} />
            <Glossy color={COLORS.ice} />
          </mesh>
          <mesh rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.045, 0.007, 8, 32]} />
            <Glossy color={COLORS.teal} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function Briefcase() {
  return (
    <group position={[-0.78, 0, 1.0]} rotation={[0, 0.5, 0]}>
      <RoundedBox args={[0.44, 0.3, 0.13]} radius={0.03} smoothness={4} position={[0, 0.15, 0]}>
        <Matte color={COLORS.tealDeep} roughness={0.45} />
      </RoundedBox>
      {/* handle */}
      <mesh position={[0, 0.3, 0]}>
        <torusGeometry args={[0.06, 0.014, 8, 24, Math.PI]} />
        <Matte color={COLORS.navy} />
      </mesh>
      {/* clasps and a band */}
      {[-0.11, 0.11].map((x) => (
        <mesh key={x} position={[x, 0.24, 0.067]}>
          <boxGeometry args={[0.04, 0.025, 0.01]} />
          <Glossy color={COLORS.turquoise} />
        </mesh>
      ))}
      <mesh position={[0, 0.17, 0.066]}>
        <boxGeometry args={[0.44, 0.015, 0.005]} />
        <Matte color={COLORS.teal} />
      </mesh>
    </group>
  );
}

/* ==================================================================
 * 4. CANDIDATE on an office chair (faces the laptop, seen over the shoulder)
 * ================================================================== */
function Chair() {
  return (
    <group>
      <RoundedBox args={[0.5, 0.07, 0.46]} radius={0.03} position={[0, 0.47, 0.06]}>
        <Matte color={COLORS.teal} />
      </RoundedBox>
      <RoundedBox args={[0.48, 0.3, 0.06]} radius={0.03} position={[0, 0.72, 0.3]} rotation-x={0.08}>
        <Matte color={COLORS.teal} />
      </RoundedBox>
      <mesh position={[0, 0.27, 0.06]}>
        <cylinderGeometry args={[0.03, 0.03, 0.36, 12]} />
        <Glossy color="#9fb6c3" />
      </mesh>
      <mesh position={[0, 0.05, 0.06]}>
        <cylinderGeometry args={[0.26, 0.26, 0.03, 32]} />
        <Glossy color={COLORS.tealDeep} />
      </mesh>
    </group>
  );
}

function Candidate({ isAnimated }) {
  const torsoRef = useRef(null);
  const headRef = useRef(null);
  const forearmRefs = useRef([]);

  // Subtle life: breathing, a small head movement and light typing.
  useFrame(({ clock }) => {
    if (!isAnimated) return;
    const time = clock.elapsedTime;
    torsoRef.current.scale.y = 1 + Math.sin(time * 1.6) * 0.012;
    headRef.current.rotation.x = -0.08 + Math.sin(time * 0.7) * 0.05;
    headRef.current.rotation.y = Math.sin(time * 0.35) * 0.08;
    forearmRefs.current.forEach((forearm, index) => {
      if (forearm) forearm.rotation.x = 1.14 + Math.sin(time * 8 + index * 1.7) * 0.02;
    });
  });

  return (
    <group position={[-0.12, 0, 0.88]}>
      <Chair />

      {/* Legs (thighs forward under the desk, shins down, shoes) */}
      {[-0.1, 0.1].map((x) => (
        <group key={x} position={[x, 0.53, 0.02]}>
          <mesh rotation-x={Math.PI / 2} position={[0, 0, -0.18]}>
            <capsuleGeometry args={[0.075, 0.3, 6, 12]} />
            <Matte color={COLORS.navy} />
          </mesh>
          <mesh position={[0, -0.25, -0.38]}>
            <capsuleGeometry args={[0.065, 0.36, 6, 12]} />
            <Matte color={COLORS.navy} />
          </mesh>
          <RoundedBox args={[0.11, 0.07, 0.2]} radius={0.03} position={[0, -0.49, -0.43]}>
            <Glossy color={COLORS.tealDeep} />
          </RoundedBox>
        </group>
      ))}

      {/* Upper body */}
      <group ref={torsoRef} position={[0, 0.62, 0.04]}>
        {/* Teal blazer */}
        <mesh position={[0, 0.26, 0]} rotation-x={-0.12}>
          <capsuleGeometry args={[0.17, 0.3, 8, 16]} />
          <Matte color={COLORS.teal} roughness={0.6} />
        </mesh>
        {/* White shirt collar */}
        <mesh position={[0, 0.5, -0.05]} rotation-x={-0.2}>
          <cylinderGeometry args={[0.075, 0.09, 0.06, 16]} />
          <Matte color={COLORS.white} />
        </mesh>
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.052, 0.058, 0.1, 12]} />
          <Matte color={COLORS.skin} />
        </mesh>

        {/* Head with hair and ears */}
        <group ref={headRef} position={[0, 0.7, -0.01]}>
          <mesh>
            <sphereGeometry args={[0.15, 32, 32]} />
            <Matte color={COLORS.skin} roughness={0.6} />
          </mesh>
          <mesh rotation-x={0.6} scale={1.05}>
            <sphereGeometry args={[0.15, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <Matte color={COLORS.hair} roughness={0.7} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.148, -0.01, 0.01]}>
              <sphereGeometry args={[0.03, 12, 12]} />
              <Matte color={COLORS.skin} />
            </mesh>
          ))}
        </group>

        {/* Arms: shoulder → elbow → forearm resting towards the laptop */}
        {[-1, 1].map((side, index) => (
          <group key={side} position={[side * 0.2, 0.44, -0.02]} rotation={[0.55, 0, side * 0.08]}>
            <mesh position={[0, -0.13, 0]}>
              <capsuleGeometry args={[0.055, 0.2, 6, 12]} />
              <Matte color={COLORS.teal} roughness={0.6} />
            </mesh>
            <group
              position={[0, -0.26, 0]}
              rotation={[1.14, 0, -side * 0.15]}
              ref={(element) => {
                forearmRefs.current[index] = element;
              }}
            >
              <mesh position={[0, -0.17, 0]}>
                <capsuleGeometry args={[0.048, 0.28, 6, 12]} />
                <Matte color={COLORS.teal} roughness={0.6} />
              </mesh>
              <mesh position={[0, -0.36, 0]}>
                <sphereGeometry args={[0.05, 16, 16]} />
                <Matte color={COLORS.skin} />
              </mesh>
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

/* ==================================================================
 * 5. FLOATING UI — resume, question, job offer, career progress
 * ================================================================== */

/** A white rounded card that faces the camera and floats. */
function FloatingCard({ position, size, speed, children, rotation = [0, 0.55, 0], color = COLORS.white }) {
  return (
    <Float speed={speed} rotationIntensity={0.15} floatIntensity={0.35} floatingRange={[-0.04, 0.04]}>
      <group position={position} rotation={rotation}>
        <RoundedBox args={[size[0], size[1], 0.025]} radius={0.03} smoothness={4}>
          <Matte color={color} roughness={0.4} />
        </RoundedBox>
        <group position={[0, 0, 0.013]}>{children}</group>
      </group>
    </Float>
  );
}

/** Floating resume / CV document. */
function ResumeCard({ speed }) {
  return (
    <FloatingCard position={[-1.42, 1.5, -0.2]} size={[0.5, 0.68]} speed={speed} rotation={[0, 0.45, 0.05]} color={COLORS.paper}>
      <Flat size={[0.5, 0.035]} position={[0, 0.31]} color={COLORS.teal} />
      {/* photo */}
      <mesh position={[-0.14, 0.2, 0.002]}>
        <circleGeometry args={[0.055, 24]} />
        <Matte color={COLORS.aqua} />
      </mesh>
      <mesh position={[-0.14, 0.21, 0.004]}>
        <circleGeometry args={[0.025, 20]} />
        <Matte color={COLORS.teal} />
      </mesh>
      {/* name and role */}
      <Flat size={[0.2, 0.03]} position={[0.05, 0.22]} color={COLORS.navy} />
      <Flat size={[0.14, 0.02]} position={[0.02, 0.175]} color={COLORS.sky} />
      {/* experience lines */}
      {[0.38, 0.32, 0.36, 0.28, 0.34].map((width, index) => (
        <Flat key={index} size={[width, 0.018]} position={[-0.19 + width / 2, 0.08 - index * 0.055]} color={COLORS.line} />
      ))}
      {/* skill chips */}
      {[-0.13, 0.0, 0.13].map((x) => (
        <Flat key={x} size={[0.1, 0.035]} position={[x, -0.24]} color={COLORS.aqua} />
      ))}
    </FloatingCard>
  );
}

/** Speech bubble with a "?" — interview questions. */
function QuestionBubble({ speed }) {
  return (
    <FloatingCard position={[1.3, 1.7, -0.45]} size={[0.38, 0.32]} speed={speed} color={COLORS.teal}>
      {/* bubble tail */}
      <mesh position={[-0.1, -0.17, -0.013]} rotation-z={Math.PI}>
        <coneGeometry args={[0.04, 0.07, 3]} />
        <Matte color={COLORS.teal} />
      </mesh>
      {/* "?" built from a torus arc, a stem and a dot */}
      <group position={[0, 0.03, 0.01]}>
        <mesh rotation-z={-1.22}>
          <torusGeometry args={[0.055, 0.016, 8, 24, 4.0]} />
          <meshStandardMaterial color={COLORS.white} roughness={0.3} />
        </mesh>
        <mesh position={[0.008, -0.08, 0]}>
          <cylinderGeometry args={[0.016, 0.016, 0.05, 10]} />
          <meshStandardMaterial color={COLORS.white} roughness={0.3} />
        </mesh>
        <mesh position={[0.008, -0.135, 0]}>
          <sphereGeometry args={[0.02, 12, 12]} />
          <meshStandardMaterial color={COLORS.white} roughness={0.3} />
        </mesh>
      </group>
    </FloatingCard>
  );
}

/** Job opportunity card with a "shortlisted" check badge. */
function JobOfferCard({ speed }) {
  return (
    <FloatingCard position={[1.6, 1.08, 0.35]} size={[0.5, 0.28]} speed={speed}>
      {/* mini briefcase icon */}
      <RoundedBox args={[0.11, 0.08, 0.02]} radius={0.012} position={[-0.15, -0.01, 0.01]}>
        <Matte color={COLORS.teal} />
      </RoundedBox>
      <mesh position={[-0.15, 0.03, 0.01]}>
        <torusGeometry args={[0.022, 0.006, 6, 16, Math.PI]} />
        <Matte color={COLORS.teal} />
      </mesh>
      <Flat size={[0.2, 0.026]} position={[0.06, 0.03]} color={COLORS.navy} />
      <Flat size={[0.14, 0.02]} position={[0.03, -0.02]} color={COLORS.line} />
      <Flat size={[0.1, 0.02]} position={[0.01, -0.06]} color={COLORS.aqua} />
      {/* check badge */}
      <group position={[0.22, 0.12, 0.02]}>
        <mesh>
          <circleGeometry args={[0.05, 24]} />
          <Matte color={COLORS.secondary} />
        </mesh>
        <mesh position={[-0.012, -0.004, 0.002]} rotation-z={0.8}>
          <planeGeometry args={[0.012, 0.035]} />
          <meshBasicMaterial color={COLORS.white} />
        </mesh>
        <mesh position={[0.012, 0.006, 0.002]} rotation-z={-0.6}>
          <planeGeometry args={[0.012, 0.058]} />
          <meshBasicMaterial color={COLORS.white} />
        </mesh>
      </group>
    </FloatingCard>
  );
}

/** Rising bar chart — career progress. */
function CareerProgressCard({ speed }) {
  const bars = [
    { x: -0.12, height: 0.08, color: COLORS.sky },
    { x: 0, height: 0.14, color: COLORS.turquoise },
    { x: 0.12, height: 0.2, color: COLORS.teal },
  ];
  return (
    <FloatingCard position={[-0.42, 1.98, -0.62]} size={[0.44, 0.34]} speed={speed}>
      {bars.map((bar) => (
        <RoundedBox
          key={bar.x}
          args={[0.07, bar.height, 0.03]}
          radius={0.01}
          position={[bar.x, -0.12 + bar.height / 2, 0.015]}
        >
          <Matte color={bar.color} roughness={0.4} />
        </RoundedBox>
      ))}
      {/* upward arrow */}
      <mesh position={[0.15, 0.12, 0.02]} rotation-z={-0.6}>
        <coneGeometry args={[0.03, 0.06, 3]} />
        <Matte color={COLORS.secondary} />
      </mesh>
    </FloatingCard>
  );
}

/* ==================================================================
 * 6. WORKSPACE — assembles everything and adds sway + pointer tilt
 * ================================================================== */
function Workspace({ isAnimated }) {
  const groupRef = useRef(null);
  const { viewport } = useThree();

  // Fit the illustration to the canvas (shrinks on small panels).
  const scale = Math.min(1, viewport.width / 4.4, viewport.height / 2.95);
  const BASE_TURN = 0.2; // turns the laptop screen slightly towards the viewer

  useFrame((state) => {
    if (!isAnimated || !groupRef.current) return;
    const time = state.clock.elapsedTime;
    const pointerX = THREE.MathUtils.clamp(state.pointer.x, -1, 1);
    const pointerY = THREE.MathUtils.clamp(state.pointer.y, -1, 1);
    const targetTurn = BASE_TURN + Math.sin(time * 0.25) * 0.05 + pointerX * 0.12;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetTurn, 0.04);
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, -pointerY * 0.04, 0.04);
  });

  return (
    <group ref={groupRef} scale={scale} position={[0.1 * scale, -0.9 * scale, 0]} rotation={[0, BASE_TURN, 0]}>
      {/* Soft floor disc grounds the illustration */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.001, 0.25]}>
        <circleGeometry args={[1.55, 64]} />
        <meshBasicMaterial color={COLORS.skySoft} transparent opacity={0.85} toneMapped={false} />
      </mesh>
      <ContactShadows position={[0, 0.003, 0.2]} scale={5} blur={2.2} far={2.4} opacity={0.35} color="#0b5566" frames={isAnimated ? Infinity : 1} />

      <Desk />
      <Laptop isAnimated={isAnimated} />
      <Microphone />
      <Briefcase />
      <Candidate isAnimated={isAnimated} />

      <ResumeCard speed={isAnimated ? 1.4 : 0} />
      <QuestionBubble speed={isAnimated ? 1.8 : 0} />
      <JobOfferCard speed={isAnimated ? 1.2 : 0} />
      <CareerProgressCard speed={isAnimated ? 1.6 : 0} />
    </group>
  );
}

/* ==================================================================
 * 7. CANVAS
 * ================================================================== */
export default function InterviewScene({ reducedMotion = false, isPaused = false }) {
  const [isContextLost, setIsContextLost] = useState(false);

  if (isContextLost) return <InterviewSceneFallback />;

  let frameloop = 'always';
  if (reducedMotion) frameloop = 'demand'; // one still frame
  if (isPaused) frameloop = 'never'; // off-screen: no GPU work

  return (
    <div className={styles.canvasWrap} aria-hidden="true">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [3.3, 1.45, 4.3], fov: 26 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        frameloop={frameloop}
        eventSource={document.getElementById('root')}
        eventPrefix="client"
        onCreated={({ camera, gl }) => {
          camera.lookAt(0, 0, 0);
          gl.domElement.addEventListener('webglcontextlost', (event) => {
            event.preventDefault();
            setIsContextLost(true);
          });
        }}
      >
        <StudioLighting />
        {/* Extra soft sky light keeps the white desk and cards bright */}
        <hemisphereLight args={['#ffffff', '#d9ecf6', 0.9]} />
        <Workspace isAnimated={!reducedMotion} />
      </Canvas>
    </div>
  );
}
