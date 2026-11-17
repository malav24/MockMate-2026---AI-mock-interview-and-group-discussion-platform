import { forwardRef, useLayoutEffect, useMemo, useRef } from 'react';
import { RoundedBox } from '@react-three/drei';
import { RoundedBoxGeometry } from 'three-stdlib';
import { Object3D } from 'three';
import { animated } from '@react-spring/three';
import { BASE, LID, SCREEN, HINGE_POSITION } from './laptopDimensions';

/**
 * LaptopModel — a procedurally modelled aluminium laptop (no external
 * model file, so nothing to download and nothing that can 404).
 *
 *   base   : aluminium unibody, recessed keyboard well, individual keys,
 *            glass trackpad, front lip and rubber feet
 *   hinge  : visible hinge barrel along the back edge
 *   lid    : aluminium shell, black glass bezel, display panel, camera,
 *            and a logo on the back
 *
 * The lid is an <animated.group> whose x-rotation (`lidRotation`, a spring
 * value from LaptopAnimation) turns it around the real hinge axis.
 * `children` are rendered inside the lid at the display's centre — that's
 * where DashboardScreen mounts the live dashboard.
 */

// Materials are plain objects so they are created once, not per render.
const ALUMINIUM = { color: '#d9e1e8', metalness: 0.82, roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.4 };
const ALUMINIUM_DARK = { color: '#bcc7d1', metalness: 0.85, roughness: 0.38 };
const KEY = { color: '#2a3340', metalness: 0.15, roughness: 0.55 };
const GLASS_BLACK = { color: '#05080d', metalness: 0.4, roughness: 0.08, clearcoat: 1 };

/* ---------- Keyboard layout ---------- */

// Each row is a list of key widths in "key units". Every row adds up to
// 14.5 units, like a real compact laptop keyboard.
const KEY_ROWS = [
  { height: 0.55, keys: Array(14).fill(14.5 / 14) }, // function row (half height)
  { height: 1, keys: [...Array(13).fill(1), 1.5] }, // numbers + backspace
  { height: 1, keys: [1.5, ...Array(13).fill(1)] }, // tab + letters
  { height: 1, keys: [1.75, ...Array(11).fill(1), 1.75] }, // caps + letters + return
  { height: 1, keys: [2.25, ...Array(10).fill(1), 2.25] }, // shifts
  { height: 1, keys: [1, 1, 1, 1.25, 5, 1.25, 1, 3] }, // modifiers + space + arrows
];
const KEYBOARD_WIDTH = 2.62;
const KEY_UNIT = KEYBOARD_WIDTH / 14.5;
const KEY_GAP = 0.024;
const KEY_HEIGHT = 0.018;
const KEYBOARD_BACK_Z = -0.92; // z of the top edge of the keyboard

function buildKeyLayout() {
  const keys = [];
  let z = KEYBOARD_BACK_Z;
  for (const row of KEY_ROWS) {
    const rowDepth = row.height * KEY_UNIT;
    let x = -KEYBOARD_WIDTH / 2;
    for (const units of row.keys) {
      const width = units * KEY_UNIT;
      keys.push({ x: x + width / 2, z: z + rowDepth / 2, width: width - KEY_GAP, depth: rowDepth - KEY_GAP });
      x += width;
    }
    z += rowDepth;
  }
  return { keys, frontZ: z };
}

/** All keys in ONE draw call (InstancedMesh), each scaled to its width. */
function Keyboard() {
  const meshRef = useRef(null);
  const { keys } = useMemo(buildKeyLayout, []);
  const geometry = useMemo(() => new RoundedBoxGeometry(1, KEY_HEIGHT, 1, 2, 0.006), []);

  useLayoutEffect(() => {
    const dummy = new Object3D();
    keys.forEach((key, index) => {
      dummy.position.set(key.x, BASE.height + KEY_HEIGHT / 2 - 0.004, key.z);
      dummy.scale.set(key.width, 1, key.depth);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(index, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [keys]);

  return (
    <instancedMesh ref={meshRef} args={[geometry, undefined, keys.length]} castShadow receiveShadow>
      <meshStandardMaterial {...KEY} />
    </instancedMesh>
  );
}

/* ---------- Base ---------- */

function Base() {
  const { frontZ } = useMemo(buildKeyLayout, []);
  const wellDepth = frontZ - KEYBOARD_BACK_Z + 0.08;

  return (
    <group>
      {/* Unibody */}
      <RoundedBox
        args={[BASE.width, BASE.height, BASE.depth]}
        radius={BASE.radius}
        smoothness={4}
        position={[0, BASE.height / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial {...ALUMINIUM} />
      </RoundedBox>

      {/* Recessed keyboard well */}
      <mesh rotation-x={-Math.PI / 2} position={[0, BASE.height + 0.0005, KEYBOARD_BACK_Z + wellDepth / 2 - 0.04]} receiveShadow>
        <planeGeometry args={[KEYBOARD_WIDTH + 0.08, wellDepth]} />
        <meshStandardMaterial color="#b9c3cc" metalness={0.7} roughness={0.5} />
      </mesh>

      <Keyboard />

      {/* Speaker grilles either side of the keyboard */}
      {[-1, 1].map((side) => (
        <mesh key={side} rotation-x={-Math.PI / 2} position={[side * 1.47, BASE.height + 0.0006, KEYBOARD_BACK_Z + wellDepth / 2 - 0.04]}>
          <planeGeometry args={[0.1, wellDepth - 0.05]} />
          <meshStandardMaterial color="#aeb9c3" metalness={0.6} roughness={0.7} />
        </mesh>
      ))}

      {/* Glass trackpad */}
      <RoundedBox args={[1.3, 0.006, 0.78]} radius={0.003} smoothness={2} position={[0, BASE.height + 0.001, 0.56]} receiveShadow>
        <meshPhysicalMaterial color="#e6edf3" metalness={0.25} roughness={0.18} clearcoat={1} clearcoatRoughness={0.08} />
      </RoundedBox>

      {/* Front lip notch (for opening the lid) */}
      <mesh position={[0, BASE.height - 0.012, BASE.depth / 2 - 0.004]}>
        <boxGeometry args={[0.42, 0.024, 0.012]} />
        <meshStandardMaterial {...ALUMINIUM_DARK} />
      </mesh>

      {/* Rubber feet */}
      {[
        [-1.35, -0.85],
        [1.35, -0.85],
        [-1.35, 0.85],
        [1.35, 0.85],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.004, z]}>
          <cylinderGeometry args={[0.07, 0.07, 0.008, 20]} />
          <meshStandardMaterial color="#6b7783" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- Hinge ---------- */

function Hinge() {
  return (
    <mesh rotation-z={Math.PI / 2} position={HINGE_POSITION} castShadow>
      <cylinderGeometry args={[0.042, 0.042, 2.5, 32]} />
      <meshStandardMaterial color="#8d99a5" metalness={0.9} roughness={0.28} />
    </mesh>
  );
}

/* ---------- Lid ---------- */

/**
 * The lid is modelled UPRIGHT (local +y up, display facing local +z) with
 * its bottom edge on the hinge, so rotating the group about x opens/closes
 * it around the hinge axis.
 */
const Lid = forwardRef(function Lid({ lidRotation, displayMaterialRef, children }, ref) {
  const lidCenterY = LID.height / 2 + 0.02;

  return (
    <animated.group ref={ref} position={HINGE_POSITION} rotation-x={lidRotation}>
      {/* Aluminium shell (its back face is the outside of the lid) */}
      <RoundedBox
        args={[LID.width, LID.height, LID.thickness]}
        radius={0.04}
        smoothness={4}
        position={[0, lidCenterY, -LID.thickness / 2]}
        castShadow
      >
        <meshPhysicalMaterial {...ALUMINIUM} />
      </RoundedBox>

      {/* Black glass bezel */}
      <mesh position={[0, lidCenterY, 0.0012]}>
        <planeGeometry args={[LID.width - 0.07, LID.height - 0.07]} />
        <meshPhysicalMaterial {...GLASS_BLACK} />
      </mesh>

      {/* Display panel — its emissive glow is driven by the lid angle */}
      <mesh position={[0, SCREEN.centerY, 0.0024]}>
        <planeGeometry args={[SCREEN.width, SCREEN.height]} />
        <meshStandardMaterial
          ref={displayMaterialRef}
          color="#0a1420"
          emissive="#e8f6fb"
          emissiveIntensity={0}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>

      {/* Webcam */}
      <mesh position={[0, SCREEN.centerY + SCREEN.height / 2 + 0.05, 0.003]}>
        <circleGeometry args={[0.014, 20]} />
        <meshStandardMaterial color="#1b2733" metalness={0.5} roughness={0.2} />
      </mesh>

      {/* Logo on the back of the lid — a soft turquoise MockMate mark */}
      <mesh position={[0, lidCenterY, -LID.thickness - 0.0015]} rotation-y={Math.PI}>
        <ringGeometry args={[0.13, 0.17, 48]} />
        <meshStandardMaterial color="#14b8c4" emissive="#14b8c4" emissiveIntensity={0.35} metalness={0.6} roughness={0.3} />
      </mesh>

      {/* Anchor at the display's centre — DashboardScreen mounts here */}
      <group position={[0, SCREEN.centerY, 0.004]}>{children}</group>
    </animated.group>
  );
});

/**
 * @param {object} props
 * @param {import('@react-spring/three').SpringValue} props.lidRotation
 * @param {React.Ref} props.displayMaterialRef  the display's material (glow)
 * @param {React.ReactNode} props.children      content for the display
 */
export default function LaptopModel({ lidRotation, displayMaterialRef, children }) {
  return (
    <group>
      <Base />
      <Hinge />
      <Lid lidRotation={lidRotation} displayMaterialRef={displayMaterialRef}>
        {children}
      </Lid>
    </group>
  );
}
