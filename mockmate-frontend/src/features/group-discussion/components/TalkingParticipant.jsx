import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { AGENTS } from '../data/agentProfiles';
import { createPhotoFaceMaterial } from '../talking-head/photoFaceMaterial';
import { useLipSync } from '../hooks/useLipSync';
import { useParticipantAnimation } from '../hooks/useParticipantAnimation';

/**
 * One photographic participant (AVA, LEO or MAX), seated behind the 3D
 * table. The same component and the same animation framework serve all
 * three; only the agent's profile (image + facial rig) differs.
 *
 * @param {'AVA'|'LEO'|'MAX'} agentId
 * @param {number} height      height of the photo in scene units
 * @param {number} baseY       table-top height (bottom of the photo)
 * @param {number} z           depth (just inside the table's back edge)
 * @param {number} revealDelay entrance delay in seconds
 * @param {boolean} revealed   starts the entrance animation
 */
export default function TalkingParticipant({ agentId, height = 1.1, baseY = 0.8, z = -1.2, revealDelay = 0, revealed = true }) {
  const agent = AGENTS[agentId];
  const texture = useTexture(agent.image);
  const gl = useThree((state) => state.gl);
  const mesh = useRef();
  const reveal = useRef({ t: -revealDelay });
  const lipSync = useLipSync(agentId);
  const animate = useParticipantAnimation(agentId);

  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.needsUpdate = true;
  }, [texture, gl]);

  const material = useMemo(() => createPhotoFaceMaterial(texture, agent.rig), [texture, agent.rig]);
  useEffect(() => () => material.dispose(), [material]);

  const [w, h] = agent.rig.size;
  const width = (height * w) / h;

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    // entrance: rise and fade in
    if (revealed) reveal.current.t += Math.min(delta, 0.25);
    const k = Math.min(1, Math.max(0, reveal.current.t / 0.9));
    const ease = 1 - Math.pow(1 - k, 3);
    material.uniforms.uOpacity.value = ease;
    if (mesh.current) mesh.current.position.y = baseY + height / 2 - 0.05 - (1 - ease) * 0.12;

    animate(material.uniforms, dt, lipSync(dt));
  });

  return (
    <mesh
      ref={mesh}
      position={[agent.seat.x, baseY + height / 2 - 0.05, z]}
      rotation={[0, agent.seat.turn, 0]}
      material={material}
      renderOrder={2}
    >
      <planeGeometry args={[width, height]} />
    </mesh>
  );
}
