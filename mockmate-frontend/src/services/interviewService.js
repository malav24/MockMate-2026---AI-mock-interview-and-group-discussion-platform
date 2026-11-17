import { USE_MOCK_API, mockDelay, request } from './apiClient';
import { INTERVIEW_QUESTIONS } from '@/data/mockQuestions';
import { saveSessionResult, buildRubricResult } from './analyticsService';
import { getDomainById } from '@/data/domains';

/**
 * Interview service — FastAPI "Question engine" + "Session" endpoints:
 *   POST /interviews                    { domainId, difficulty, basis, questionCount (1–15), instructions } → { sessionId, questions }
 *   POST /interviews/{id}/answers       FormData(audio, questionId)                    → { transcript, metrics }
 *   POST /interviews/{id}/frames        FormData(frame)                                → presence signals
 *   POST /interviews/{id}/complete      { answeredQuestionIds, integrityEvents }       → { result }
 *
 * AI pipeline on the backend:
 *   • questions — Gemini, from the student's resume and assigned domain
 *   • answers   — Whisper speech-to-text (Google STT fallback) → transcript,
 *                 speaking pace, clarity and filler words
 *   • presence  — YOLO + OpenCV on the camera feed (gaze, posture)
 *   • scoring   — the scoring engine combines all three into 100 points
 */

/**
 * Creates an interview session and returns its questions.
 * @param {{ domainId: string, basis: 'resume'|'domain', questionCount: number }} config
 */
export async function createInterviewSession({ domainId, difficulty, basis, questionCount, instructions = '' }) {
  if (!USE_MOCK_API) {
    return request('/interviews', {
      method: 'POST',
      body: { domainId, difficulty, basis, questionCount, instructions },
    });
  }

  await mockDelay(500);
  const domainQuestions = INTERVIEW_QUESTIONS[domainId] ?? INTERVIEW_QUESTIONS['computer-science'];

  // Domain-only sessions skip questions that are generated from the resume.
  const pool =
    basis === 'domain'
      ? domainQuestions.filter((question) => question.basis !== 'resume')
      : domainQuestions;

  return {
    sessionId: `int-${Date.now()}`,
    questions: pool.slice(0, questionCount),
  };
}

/**
 * Sends one recorded answer for transcription and delivery analysis.
 * Offline mode keeps the audio on the device and returns null.
 * @param {{ sessionId: string, questionId: string, audio: Blob }} answer
 * @returns {Promise<{ transcript: string, metrics: object } | null>}
 */
export async function submitAnswerAudio({ sessionId, questionId, audio }) {
  if (USE_MOCK_API) return null;
  const formData = new FormData();
  formData.append('questionId', questionId);
  formData.append('audio', audio, `${questionId}.webm`);
  return request(`/interviews/${sessionId}/answers`, { method: 'POST', body: formData });
}

/**
 * Sends one camera frame for presence analysis (YOLO + OpenCV).
 * The server analyses it in memory and discards it. No-op offline.
 */
export async function submitPresenceFrame({ sessionId, frame }) {
  if (USE_MOCK_API) return null;
  const formData = new FormData();
  formData.append('frame', frame, 'frame.jpg');
  return request(`/interviews/${sessionId}/frames`, { method: 'POST', body: formData });
}

/**
 * Completes the interview and returns its scorecard.
 * Offline mode builds it with the transparent baseline in analyticsService.
 */
export async function completeInterview({
  config,
  questions,
  answeredCount,
  durationSeconds,
  fillerWordCount,
  integrityWarnings,
}) {
  if (!USE_MOCK_API) {
    return request(`/interviews/${config.sessionId}/complete`, {
      method: 'POST',
      body: { answeredCount, durationSeconds, fillerWordCount, integrityWarnings },
    });
  }

  await mockDelay(1500);
  const completionRatio = questions.length ? answeredCount / questions.length : 0;
  const domain = getDomainById(config.domainId);

  const result = buildRubricResult({
    mode: 'interview',
    title: `Mock Interview — ${domain.name}`,
    domainId: config.domainId,
    durationSeconds,
    completionRatio,
    fillerWordCount,
    integrityWarnings,
    details: {
      difficulty: config.difficultyLabel,
      questionCount: questions.length,
      answered: answeredCount,
      basis: config.basis === 'resume' ? 'Resume + domain' : 'Domain only',
    },
    questionLabels: questions.map((_, index) => `Q${index + 1}`),
    answeredCount,
  });

  saveSessionResult(result);
  return result;
}
