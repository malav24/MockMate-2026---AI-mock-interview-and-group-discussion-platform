/**
 * AVA, LEO, MAX and MOD — identity, seating and the facial rig for each
 * photographic participant.
 *
 * Images: /public/assets/group-discussion/{ava,leo,max}.png — cut out of
 * the reference photograph with background removal (transparent PNG,
 * upscaled 4× with an EDSR super-resolution model, never redrawn).
 *
 * Rig values are pixel positions in each PNG, measured with a 68-point
 * facial-landmark model and checked by hand:
 *   mouth  lip outline (upper/lower, outer/inner edges) and corners
 *   eyes   eye centres and size (for blinking)
 *   brows  brow line (for raises)
 *   face   head outline (for head movement)
 * Tuning:
 *   restUp / restDown  lip movement at rest (negative closes an open mouth
 *                      in the photo, e.g. MAX was photographed mid-sentence)
 *   openDown / openUp  lip travel at full opening
 *   drawTeeth          draw upper teeth inside the mouth when the photo
 *                      shows none (closed-mouth photos)
 */
export const AGENT_IDS = ['AVA', 'LEO', 'MAX'];

export const AGENTS = {
  AVA: {
    id: 'AVA',
    name: 'AVA',
    role: 'Discussion Facilitator AI',
    shortRole: 'Facilitator',
    description: 'Connects arguments, brings in new perspectives and keeps the discussion balanced.',
    accent: '#d9708f',
    image: '/assets/group-discussion/ava.png',
    seat: { x: -1.72, turn: 0.06 },
    rig: {
      size: [808, 908],
      mouth: { x: 393.8, halfWidth: 50.6, cornerY: 273.0, upperOuter: 269.0, upperInner: 276.5, lowerInner: 293.0, lowerOuter: 304.8 },
      nose: { x: 392.6, y: 258.4 },
      chin: { x: 395.0, y: 354.8 },
      jawHalfWidth: 85.8,
      eyes: [
        { x: 341.3, y: 191.0, rx: 19.4, ry: 5.1 },
        { x: 436.1, y: 189.4, rx: 18.0, ry: 4.8 },
      ],
      brows: { x: 388.4, y: 163.6, halfWidth: 86.3 },
      face: { x: 392.3, top: 63.7, bottom: 354.8, halfWidth: 101.7 },
      restUp: 0,
      restDown: -3,
      openUp: 2.5,
      openDown: 17,
      drawTeeth: false,
      cavityColor: [0.045, 0.011, 0.012],
    },
  },
  LEO: {
    id: 'LEO',
    name: 'LEO',
    role: 'Analytical Thinker AI',
    shortRole: 'Analyst',
    description: 'Reasons step by step with evidence, weighing advantages against disadvantages.',
    accent: '#6f8597',
    image: '/assets/group-discussion/leo.png',
    seat: { x: 0, turn: 0 },
    rig: {
      size: [850, 912],
      mouth: { x: 426.8, halfWidth: 44.9, cornerY: 297.5, upperOuter: 295.9, upperInner: 302.0, lowerInner: 302.0, lowerOuter: 313.9 },
      nose: { x: 425.9, y: 274.5 },
      chin: { x: 428.7, y: 372.0 },
      jawHalfWidth: 85.2,
      eyes: [
        { x: 378.6, y: 204.9, rx: 18.4, ry: 5.6 },
        { x: 469.9, y: 203.3, rx: 17.6, ry: 5.2 },
      ],
      brows: { x: 422.9, y: 179.2, halfWidth: 86.4 },
      face: { x: 426.4, top: 73.8, bottom: 372.0, halfWidth: 102.5 },
      restUp: 0,
      restDown: 0,
      openUp: 2.5,
      openDown: 16,
      drawTeeth: true,
      cavityColor: [0.045, 0.011, 0.012],
    },
  },
  MAX: {
    id: 'MAX',
    name: 'MAX',
    role: 'Critical Challenger AI',
    shortRole: 'Challenger',
    description: 'Questions assumptions and brings counterarguments — firmly, never rudely.',
    accent: '#2f4f86',
    image: '/assets/group-discussion/max.png',
    seat: { x: 1.72, turn: -0.06 },
    rig: {
      size: [818, 904],
      mouth: { x: 429.2, halfWidth: 41.5, cornerY: 297.0, upperOuter: 286.0, upperInner: 291.0, lowerInner: 319.0, lowerOuter: 330.0 },
      nose: { x: 428.8, y: 268.0 },
      chin: { x: 429.1, y: 388.3 },
      jawHalfWidth: 85.3,
      eyes: [
        { x: 382.6, y: 190.3, rx: 20.0, ry: 7.4 },
        { x: 476.3, y: 190.9, rx: 20.2, ry: 7.5 },
      ],
      brows: { x: 428.1, y: 143.2, halfWidth: 88.8 },
      face: { x: 428.3, top: 16.3, bottom: 388.3, halfWidth: 109.0 },
      restUp: -14,
      restDown: -14,
      openUp: 13,
      openDown: 18,
      drawTeeth: false,
      cavityColor: [0.045, 0.011, 0.012],
    },
  },
};

export const MODERATOR = {
  id: 'MOD',
  name: 'MOD',
  role: 'AI Moderator',
  description: 'Introduces the topic, manages turns and time, invites you in and closes the discussion.',
  accent: '#087f91',
};

export function speakerLabel(id, userName = 'You') {
  if (id === 'USER') return userName;
  if (id === 'MOD') return MODERATOR.name;
  return AGENTS[id]?.name ?? id;
}

export function speakerRole(id) {
  if (id === 'USER') return 'You';
  if (id === 'MOD') return 'Moderator';
  return AGENTS[id]?.shortRole ?? '';
}
