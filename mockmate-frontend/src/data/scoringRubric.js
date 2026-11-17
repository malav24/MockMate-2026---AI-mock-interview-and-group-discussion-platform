/**
 * MockMate 100-point scorecard rubric (see PPT slide "Proposed Solution").
 *
 *  - Content  → answer quality, evaluated by the language AI (Gemini)
 *  - Delivery → pace, clarity & filler words, from speech-to-text (Whisper)
 *  - Presence → gaze & posture, from computer vision (YOLO + OpenCV)
 *
 * The PPT fixes the three components and the 100-point total. The point
 * split below (50 / 30 / 20) is the default — change the numbers here
 * and every scorecard, chart and report updates automatically.
 */
export const SCORING_RUBRIC = {
  content: {
    label: 'Content',
    maxPoints: 50,
    measuredBy: 'AI answer evaluation',
    description: 'What you said — relevance, depth and structure of your answers.',
    criteria: [
      { key: 'relevance', label: 'Relevance to the question', maxPoints: 20 },
      { key: 'depth', label: 'Depth & accuracy', maxPoints: 20 },
      { key: 'structure', label: 'Structure (e.g. STAR)', maxPoints: 10 },
    ],
  },
  delivery: {
    label: 'Delivery',
    maxPoints: 30,
    measuredBy: 'Speech analysis',
    description: 'How you said it — speaking pace, clarity and filler words.',
    criteria: [
      { key: 'pace', label: 'Speaking pace', maxPoints: 10 },
      { key: 'fluency', label: 'Filler words & fluency', maxPoints: 10 },
      { key: 'clarity', label: 'Clarity', maxPoints: 10 },
    ],
  },
  presence: {
    label: 'Presence',
    maxPoints: 20,
    measuredBy: 'Computer vision',
    description: 'How you came across — gaze towards the camera and posture.',
    criteria: [
      { key: 'eyeContact', label: 'Gaze & eye contact', maxPoints: 10 },
      { key: 'composure', label: 'Posture & composure', maxPoints: 10 },
    ],
  },
};

/** Converts a 0–100 total into a performance band shown on the scorecard. */
export function getPerformanceBand(totalScore) {
  if (totalScore >= 85) return { label: 'Excellent', tone: 'success' };
  if (totalScore >= 70) return { label: 'Good', tone: 'info' };
  if (totalScore >= 55) return { label: 'Developing', tone: 'warning' };
  return { label: 'Needs practice', tone: 'danger' };
}
