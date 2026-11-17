/**
 * Laptop dimensions (world units) shared by every laptop file, so the
 * model, the screen content and the camera transition always agree.
 *
 * Coordinate system: the base sits on the floor (y = 0), its centre at the
 * origin, the hinge along its back edge. The lid pivots around the HINGE
 * axis (x axis through HINGE_POSITION) — never around its own centre.
 */
export const BASE = { width: 3.2, depth: 2.2, height: 0.1, radius: 0.045 };

export const LID = { width: 3.2, height: 2.15, thickness: 0.055 };

/** Visible display area — 16:10, like a real laptop panel. */
export const SCREEN = { width: 2.96, height: 1.85, centerY: 1.125 };
export const SCREEN_ASPECT = SCREEN.width / SCREEN.height;

/** The hinge axis: back edge of the base, at deck height. */
export const HINGE_POSITION = [0, BASE.height, -BASE.depth / 2 + 0.03];

/** Lid opening angles in degrees (0 = shut, 90 = upright). */
export const LID_ANGLE = { idle: 24, open: 110 };

/** Lid opening angle (degrees) → lid group rotation about x (radians). */
export function lidRotationX(angleDeg) {
  return Math.PI / 2 - (angleDeg * Math.PI) / 180;
}
