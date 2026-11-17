import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSpring, animated } from '@react-spring/three';
import { MathUtils } from 'three';
import styles from './LaptopInteraction.module.css';

/**
 * LaptopInteraction — wraps the laptop and handles everything the student
 * can do to it before it opens:
 *
 *   • idle      : a gentle float + slow sway
 *   • hover     : turquoise underglow and rim light, slight scale-up, the
 *                 float lifts a little, and a tooltip appears
 *   • click/tap : calls onActivate (DashboardEntrance opens the lid)
 *
 * Works with mouse, pen and touch (R3F pointer events). On touch there is
 * no hover, so the entrance overlay shows a "Tap the laptop" hint instead.
 */
export default function LaptopInteraction({ isInteractive, reducedMotion, onActivate, portalRef, children }) {
  const floatRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);
  const showHover = isHovered && isInteractive;

  // Hover response: scale + glow, springy but calm.
  const { scale, glow } = useSpring({
    scale: showHover ? 1.035 : 1,
    glow: showHover ? 1 : 0,
    config: { mass: 1, tension: 210, friction: 22 },
    immediate: reducedMotion,
  });

  // Float: alive while idle, eases to rest once the lid starts opening so
  // the camera has a steady target to fly to.
  const floatAmount = useRef(1);
  useFrame((state, delta) => {
    const group = floatRef.current;
    if (!group) return;
    const target = isInteractive && !reducedMotion ? 1 : 0;
    floatAmount.current = MathUtils.damp(floatAmount.current, target, 3, delta);
    const t = state.clock.elapsedTime;
    const lift = showHover ? 0.06 : 0;
    group.position.y = MathUtils.damp(group.position.y, (Math.sin(t * 1.1) * 0.05 + lift) * floatAmount.current, 6, delta);
    group.rotation.y = Math.sin(t * 0.45) * 0.035 * floatAmount.current;
  });

  const setCursor = (value) => {
    document.body.style.cursor = value;
  };

  return (
    <group
      onPointerOver={(event) => {
        event.stopPropagation();
        setIsHovered(true);
        if (isInteractive) setCursor('pointer');
      }}
      onPointerOut={() => {
        setIsHovered(false);
        setCursor('');
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (!isInteractive) return;
        setIsHovered(false);
        setCursor('');
        onActivate();
      }}
    >
      <group ref={floatRef}>
        <animated.group scale={scale}>{children}</animated.group>

        {/* Turquoise underglow + rim light, faded in on hover */}
        <animated.pointLight position={[0, 0.35, 1.9]} color="#2fd3d8" distance={6} intensity={glow.to((g) => g * 4)} />
        <animated.pointLight position={[0, 2.8, -1.8]} color="#5fe3e6" distance={6} intensity={glow.to((g) => g * 6)} />

        {/* Tooltip — plain DOM, follows the laptop in screen space */}
        <Html position={[0, 1.75, -0.4]} center portal={portalRef} pointerEvents="none" zIndexRange={[20, 10]}>
          <div className={`${styles.tooltip} ${showHover ? styles.visible : ''}`} role="presentation">
            <strong>Your workspace is ready</strong>
            <span>Click to open your dashboard →</span>
          </div>
        </Html>
      </group>
    </group>
  );
}
