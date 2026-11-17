import { useSpring } from '@react-spring/three';
import { LID_ANGLE, lidRotationX } from './laptopDimensions';

/**
 * Spring physics for the lid.
 *
 * A slightly heavy lid (mass) with moderate stiffness (tension) and
 * friction just under critical damping: the lid swings open, overshoots
 * by a few degrees and settles — like a real friction hinge.
 */
export const LID_SPRING = { mass: 1.5, tension: 115, friction: 17 };

/**
 * useLidAnimation — drives the lid's opening angle.
 *
 * @param {object}   options
 * @param {boolean}  options.isOpen          open (true) or partially closed
 * @param {boolean}  options.reducedMotion   jump to the end state, no spring
 * @param {Function} options.onOpened        called once the lid has settled open
 * @returns {{ angle: SpringValue<number>, rotation: SpringValue<number> }}
 *   angle    — opening angle in degrees (drives the screen glow + content)
 *   rotation — the lid group's x rotation in radians (around the hinge)
 */
export function useLidAnimation({ isOpen, reducedMotion, onOpened }) {
  const { angle } = useSpring({
    angle: isOpen ? LID_ANGLE.open : LID_ANGLE.idle,
    config: LID_SPRING,
    immediate: reducedMotion,
    onRest: (result) => {
      if (isOpen && result.finished !== false) onOpened?.();
    },
  });

  return { angle, rotation: angle.to(lidRotationX) };
}

/**
 * How "on" the display is for a given lid angle: 0 while the lid is mostly
 * closed, ramping to 1 as it passes ~95°. Used for the panel glow and the
 * dashboard's opacity, so the screen lights up as the lid opens.
 */
export function screenPowerForAngle(angleDeg) {
  const t = (angleDeg - 55) / (95 - 55);
  return Math.min(1, Math.max(0, t));
}
