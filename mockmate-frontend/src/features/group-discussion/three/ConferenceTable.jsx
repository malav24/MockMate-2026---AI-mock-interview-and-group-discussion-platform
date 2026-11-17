import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MeshReflectorMaterial } from '@react-three/drei';
import { getWoodTextures, useEdgeMaterial, useWoodMaterial } from './TableMaterials';

/**
 * The rounded oval conference table — real 3D geometry.
 *
 * The top is an extruded ellipse with a rounded (bevelled) edge and real
 * thickness; the grain runs along the length of the table. A pedestal
 * base sits underneath. Soft contact shading under each participant's
 * hands grounds the photographs on the table.
 *
 * @param {number} a       half length (x)
 * @param {number} b       half depth (z)
 * @param {number} y       height of the table top surface
 * @param {number} centerZ
 * @param {number[]} seats x positions of the seated participants
 * @param {boolean} revealed starts the entrance animation
 */
export const TABLE = { a: 3.15, b: 1.7, y: 0.8, centerZ: 0.32, thickness: 0.07 };
const BEVEL = 0.025;

function useTableGeometry(a, b, thickness) {
  return useMemo(() => {
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, a, b, 0, Math.PI * 2, false, 0);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: 0.035,
      bevelSegments: 8,
      curveSegments: 160,
    });
    // UVs from the flat position so the grain runs along the table's length
    const pos = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < pos.count; i += 1) {
      uv.setXY(i, (pos.getX(i) + a) / (2 * a), (pos.getY(i) + b) / (2 * b));
    }
    uv.needsUpdate = true;
    geometry.rotateX(-Math.PI / 2); // lie flat; top surface faces +y
    geometry.translate(0, -thickness, 0);
    geometry.computeVertexNormals();
    return geometry;
  }, [a, b, thickness]);
}

function useTopGeometry(a, b) {
  return useMemo(() => {
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, a, b, 0, Math.PI * 2, false, 0);
    const geometry = new THREE.ShapeGeometry(shape, 160);
    const pos = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < pos.count; i += 1) {
      uv.setXY(i, (pos.getX(i) + a) / (2 * a), (pos.getY(i) + b) / (2 * b));
    }
    return geometry;
  }, [a, b]);
}

/**
 * The lacquered top surface: wood grain plus soft, blurred reflections of
 * the room and the participants, like a polished conference table.
 */
function ReflectiveTop({ a, b, y, z, maxAnisotropy }) {
  const geometry = useTopGeometry(a, b);
  const { map, roughnessMap } = getWoodTextures(maxAnisotropy);
  return (
    <mesh geometry={geometry} position={[0, y + BEVEL + 0.0005, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <MeshReflectorMaterial
        map={map}
        roughnessMap={roughnessMap}
        roughness={0.55}
        metalness={0.05}
        blur={[420, 120]}
        resolution={512}
        mixBlur={1}
        mixStrength={0.85}
        mixContrast={1}
        depthScale={0.6}
        minDepthThreshold={0.3}
        maxDepthThreshold={1.4}
        mirror={0}
        envMapIntensity={0.6}
        color="#b08f78"
      />
    </mesh>
  );
}

function ContactShade({ x, z, y }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(20,10,4,0.55)');
    g.addColorStop(1, 'rgba(20,10,4,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }, []);
  return (
    <mesh position={[x, y + BEVEL + 0.003, z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[1.25, 0.32]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

export default function ConferenceTable({ seats = [], seatZ = -1.15, revealed = true }) {
  const { a, b, y, centerZ, thickness } = TABLE;
  const maxAnisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy());
  const wood = useWoodMaterial(Math.min(8, maxAnisotropy));
  const edge = useEdgeMaterial();
  const geometry = useTableGeometry(a, b, thickness);
  const group = useRef();
  const progress = useRef(0);

  useFrame((_, delta) => {
    if (!revealed || !group.current) return;
    progress.current = Math.min(1, progress.current + Math.min(delta, 0.25) / 1.3);
    const e = 1 - Math.pow(1 - progress.current, 3);
    group.current.position.y = (1 - e) * -0.35;
    group.current.scale.setScalar(0.94 + e * 0.06);
  });

  return (
    <group ref={group} position={[0, revealed ? -0.35 : -0.35, 0]}>
      <mesh geometry={geometry} material={[wood, edge]} position={[0, y, centerZ]} castShadow receiveShadow />
      <ReflectiveTop a={a} b={b} y={y} z={centerZ} maxAnisotropy={Math.min(8, maxAnisotropy)} />
      {/* pedestal base */}
      <mesh position={[0, y / 2 - 0.05, centerZ]} castShadow>
        <cylinderGeometry args={[0.55, 0.75, y - 0.1, 48]} />
        <primitive object={edge} attach="material" />
      </mesh>
      {seats.map((x) => (
        <ContactShade key={x} x={x} y={y} z={seatZ + 0.12} />
      ))}
    </group>
  );
}
