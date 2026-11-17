import { useMemo } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Soft conference-room lighting.
 *
 * A key light from above-front gives the table its sheen; the reflections
 * on the lacquer come from a small studio environment built from light
 * panels in the browser (no HDR download). A pale ice-blue wall sits
 * behind the participants, matching the light background of the photos.
 */
function BackWall() {
  const material = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#f4f9fc');
    g.addColorStop(0.55, '#dbe8ef');
    g.addColorStop(1, '#c8d8e2');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 256);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: texture });
  }, []);
  return (
    <mesh position={[0, 1.6, -3.2]} material={material}>
      <planeGeometry args={[18, 6]} />
    </mesh>
  );
}

function Floor() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
      <planeGeometry args={[30, 20]} />
      <meshStandardMaterial color="#c9d3d9" roughness={0.95} />
    </mesh>
  );
}

export default function SceneLighting() {
  return (
    <>
      <color attach="background" args={['#e7f1f7']} />
      <fog attach="fog" args={['#e7f1f7', 9, 16]} />
      <ambientLight intensity={0.45} />
      <hemisphereLight args={['#f2f8ff', '#5b3a26', 0.55]} />
      <directionalLight
        position={[1.8, 4.5, 3.2]}
        intensity={1.25}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-3, 2.5, -1]} intensity={0.35} color="#dceeff" />
      <BackWall />
      <Floor />
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={2.2} position={[0, 4, 1]} rotation-x={Math.PI / 2} scale={[8, 2.5, 1]} />
        <Lightformer intensity={1.2} position={[-4, 1.5, 2]} rotation-y={Math.PI / 2} scale={[4, 2, 1]} color="#e9f6ff" />
        <Lightformer intensity={1.0} position={[4, 1.5, 2]} rotation-y={-Math.PI / 2} scale={[4, 2, 1]} color="#fff4e8" />
        <Lightformer intensity={0.6} position={[0, 1.5, -4]} scale={[10, 3, 1]} color="#d6e7f1" />
      </Environment>
    </>
  );
}
