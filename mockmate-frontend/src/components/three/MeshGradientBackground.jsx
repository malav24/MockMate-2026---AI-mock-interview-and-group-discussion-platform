import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Vector2, Vector3, MathUtils, ShaderMaterial } from 'three';

/**
 * MeshGradientBackground — the student workspace's interactive backdrop.
 *
 * Soft, slowly flowing layers of ice blue, sky blue, light cyan and
 * turquoise, with a gentle light that follows the mouse.
 *
 * How it works: one full-screen rectangle drawn by a small fragment shader.
 *   • five soft colour "blobs" drift on slow, independent paths
 *   • a low-frequency noise field warps them, so the edges flow like silk
 *   • a soft turquoise-white light sits under the cursor; it follows the
 *     mouse through a damped spring and fades out when the mouse rests
 *   • a tiny dither removes colour banding
 *
 * Lightweight by design: a gradient has no fine detail, so it is rendered
 * at half resolution and scaled up smoothly — one draw call, no textures.
 * The mouse is read from `window`; the canvas never receives clicks.
 */

/** Hex colour → shader vec3 (kept in display colour space on purpose). */
function hexToVec3(hex) {
  const value = parseInt(hex.slice(1), 16);
  return new Vector3(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}

const PALETTE = {
  base: '#f5fafe', // near-white
  ice: '#e2f1fb', // pale ice blue
  sky: '#cfe6f8', // soft sky blue
  cyan: '#d4f4f6', // very light cyan
  turquoise: '#9fe2ea', // soft turquoise
  teal: '#86d3d8', // light teal (small accent)
  light: '#ffffff', // cursor light
};

const FLOW_SPEED = 0.055; // how fast the layers drift
const MOUSE_SPRING = { stiffness: 38, damping: 11 }; // light follows the cursor smoothly

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0); // covers the screen, no camera needed
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  uniform float uTime;
  uniform float uAspect;
  uniform vec2  uMouse;          // 0..1, origin bottom-left
  uniform float uMouseStrength;  // 0..1
  uniform vec3  uBase, uIce, uSky, uCyan, uTurquoise, uTeal, uLight;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  // Smooth value noise — used only for the gentle flowing warp.
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  // A soft round colour field.
  float blob(vec2 p, vec2 centre, float radius) {
    vec2 d = p - centre;
    return exp(-dot(d, d) / (radius * radius));
  }

  void main() {
    vec2 p = vec2(vUv.x * uAspect, vUv.y);
    float t = uTime;

    // Flowing warp
    vec2 warp = vec2(noise(p * 1.4 + t * 0.6), noise(p * 1.4 - t * 0.5 + 4.7)) - 0.5;
    vec2 q = p + warp * 0.32;

    vec3 colour = uBase;
    colour = mix(colour, uSky,       blob(q, vec2((0.12 + 0.10 * sin(t * 1.3)) * uAspect, 0.88 + 0.07 * cos(t * 1.1)), 0.58) * 0.70);
    colour = mix(colour, uTurquoise, blob(q, vec2((0.88 + 0.07 * cos(t * 0.9)) * uAspect, 0.80 + 0.09 * sin(t * 1.2)), 0.46) * 0.55);
    colour = mix(colour, uCyan,      blob(q, vec2((0.55 + 0.16 * sin(t * 0.7)) * uAspect, 0.32 + 0.10 * cos(t * 1.4)), 0.62) * 0.75);
    colour = mix(colour, uIce,       blob(q, vec2((0.25 + 0.10 * cos(t * 1.5)) * uAspect, 0.12 + 0.08 * sin(t * 0.8)), 0.55) * 0.65);
    colour = mix(colour, uTeal,      blob(q, vec2((0.98 + 0.05 * sin(t * 1.6)) * uAspect, 0.06 + 0.06 * cos(t)),        0.34) * 0.32);

    // Light that follows the mouse: a turquoise halo around a bright centre.
    vec2 mouse = vec2(uMouse.x * uAspect, uMouse.y);
    float glow = blob(p, mouse, 0.34) * uMouseStrength;
    float core = blob(p, mouse, 0.13) * uMouseStrength;
    float halo = max(glow - core, 0.0);
    colour = mix(colour, uTurquoise, halo * 0.75);
    colour = mix(colour, uLight, core * 0.7);

    // Dither against banding
    colour += (hash(gl_FragCoord.xy + fract(t)) - 0.5) / 255.0;

    gl_FragColor = vec4(colour, 1.0);
  }
`;

function GradientPlane({ reducedMotion }) {
  const { size, invalidate } = useThree();
  const pointer = useRef({ x: 0.5, y: 0.5, lastMove: -Infinity, inside: false });
  const spring = useRef({ position: new Vector2(0.5, 0.5), velocity: new Vector2() });

  const uniforms = useMemo(
    () => ({
      uTime: { value: 8 },
      uAspect: { value: 1 },
      uMouse: { value: new Vector2(0.5, 0.5) },
      uMouseStrength: { value: 0 },
      uBase: { value: hexToVec3(PALETTE.base) },
      uIce: { value: hexToVec3(PALETTE.ice) },
      uSky: { value: hexToVec3(PALETTE.sky) },
      uCyan: { value: hexToVec3(PALETTE.cyan) },
      uTurquoise: { value: hexToVec3(PALETTE.turquoise) },
      uTeal: { value: hexToVec3(PALETTE.teal) },
      uLight: { value: hexToVec3(PALETTE.light) },
    }),
    [],
  );

  // Created here (not as a JSX prop) so the material shares this exact
  // uniforms object — the values updated every frame reach the shader.
  const material = useMemo(
    () => new ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthWrite: false, depthTest: false }),
    [uniforms],
  );
  useEffect(() => () => material.dispose(), [material]);

  // Keep the gradient proportions right on any screen.
  useEffect(() => {
    uniforms.uAspect.value = size.width / size.height;
    invalidate();
  }, [size, uniforms, invalidate]);

  // Read the mouse from the whole page (the canvas itself is click-through).
  useEffect(() => {
    if (reducedMotion) return undefined;
    const onMove = (event) => {
      pointer.current.x = event.clientX / window.innerWidth;
      pointer.current.y = 1 - event.clientY / window.innerHeight;
      pointer.current.lastMove = performance.now();
      pointer.current.inside = true;
    };
    const onLeave = () => {
      pointer.current.inside = false;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
    };
  }, [reducedMotion]);

  useFrame((state, rawDelta) => {
    if (reducedMotion) return;
    const delta = Math.min(rawDelta, 0.1); // keep the spring stable after a slow frame
    uniforms.uTime.value += delta * FLOW_SPEED * 10;

    // Damped spring towards the cursor
    const { position, velocity } = spring.current;
    const target = pointer.current;
    velocity.x += ((target.x - position.x) * MOUSE_SPRING.stiffness - velocity.x * MOUSE_SPRING.damping) * delta;
    velocity.y += ((target.y - position.y) * MOUSE_SPRING.stiffness - velocity.y * MOUSE_SPRING.damping) * delta;
    position.addScaledVector(velocity, delta);
    uniforms.uMouse.value.copy(position);

    // The light shows while the mouse is in the window and fades a little
    // when it rests, so the page stays calm while reading.
    const idleSeconds = (performance.now() - target.lastMove) / 1000;
    const desired = target.inside ? (idleSeconds < 2.5 ? 1 : 0.55) : 0;
    uniforms.uMouseStrength.value = MathUtils.damp(uniforms.uMouseStrength.value, desired, 2.2, delta);
  });

  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

/**
 * @param {boolean} props.reducedMotion  draw one still frame, no mouse light
 */
export default function MeshGradientBackground({ reducedMotion = false }) {
  return (
    <Canvas
      frameloop={reducedMotion ? 'demand' : 'always'}
      dpr={0.5}
      gl={{ antialias: false, alpha: false, powerPreference: 'low-power', depth: false, stencil: false }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (event) => event.preventDefault());
      }}
      style={{ pointerEvents: 'none' }}
      aria-hidden="true"
    >
      <GradientPlane reducedMotion={reducedMotion} />
    </Canvas>
  );
}
