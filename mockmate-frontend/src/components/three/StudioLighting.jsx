import { Environment, Lightformer } from '@react-three/drei';

/**
 * StudioLighting — the bright, soft lighting shared by every MockMate 3D scene
 * (landing hero and dashboard).
 *
 * - Ambient + directional light for overall soft illumination
 * - A turquoise point light for a subtle brand-coloured glow
 * - An Environment made only of Lightformers (soft white "studio panels"),
 *   so reflections look premium without downloading an HDR file —
 *   it works fully offline.
 */
export default function StudioLighting() {
  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[3, 5, 4]} intensity={1.6} />
      <pointLight position={[-3, -1, 2]} intensity={12} color="#35c6d6" />

      <Environment resolution={128}>
        <Lightformer intensity={2.2} position={[0, 4, 3]} scale={[8, 2, 1]} color="#ffffff" />
        <Lightformer intensity={1.2} position={[-4, 0, 2]} scale={[2, 6, 1]} color="#d9f4f7" />
        <Lightformer intensity={1} position={[4, -1, 2]} scale={[2, 6, 1]} color="#e3f1fc" />
      </Environment>
    </>
  );
}
