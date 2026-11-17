import { USE_MOCK_API, mockDelay, request } from './apiClient';
import { QUIZ_QUESTIONS, QUIZ_SECTIONS, QUIZ_DURATION_SECONDS } from '@/data/mockQuiz';
import { saveSessionResult } from './analyticsService';

/**
 * Quiz & Aptitude service — FastAPI "Quiz & aptitude engine" endpoints:
 *   GET  /quizzes/aptitude              → { quizId, durationSeconds, questions (without answers) }
 *   POST /quizzes/{id}/submit  { answers } → { result }
 */

/** Returns quiz questions WITHOUT the correct answers (like a real API would). */
export async function getQuiz() {
  if (!USE_MOCK_API) {
    return request('/quizzes/aptitude');
  }
  await mockDelay(400);
  return {
    quizId: `quiz-${Date.now()}`,
    durationSeconds: QUIZ_DURATION_SECONDS,
    questions: QUIZ_QUESTIONS.map(({ answerIndex, ...question }) => question),
  };
}

/**
 * Scores the quiz. Scoring lives in the service layer, never in the UI:
 * in live mode this is a single call to the backend.
 * @param {{ answers: Record<string, number>, durationSeconds: number, domainId: string }} submission
 */
export async function submitQuiz({ quizId, answers, durationSeconds, domainId }) {
  if (!USE_MOCK_API) {
    return request(`/quizzes/${quizId}/submit`, { method: 'POST', body: { answers, durationSeconds } });
  }

  await mockDelay(1000);

  const sectionScores = Object.entries(QUIZ_SECTIONS).map(([sectionKey, sectionLabel]) => {
    const sectionQuestions = QUIZ_QUESTIONS.filter((q) => q.section === sectionKey);
    const correct = sectionQuestions.filter((q) => answers[q.id] === q.answerIndex).length;
    return { key: sectionKey, label: sectionLabel, correct, total: sectionQuestions.length };
  });

  const attempted = Object.keys(answers).length;
  const weakest = [...sectionScores].sort((a, b) => a.correct / a.total - b.correct / b.total)[0];
  const strongest = [...sectionScores].sort((a, b) => b.correct / b.total - a.correct / a.total)[0];

  const result = {
    id: `r-${Date.now()}`,
    mode: 'quiz',
    title: 'Quiz & Aptitude — Mixed set',
    domainId,
    date: new Date().toISOString(),
    durationSeconds,
    status: attempted === QUIZ_QUESTIONS.length ? 'completed' : 'incomplete',
    details: { questionCount: QUIZ_QUESTIONS.length, attempted },
    sectionScores,
    strengths: [`Strongest section: ${strongest.label} (${strongest.correct}/${strongest.total}).`],
    improvements: [
      `Weakest section: ${weakest.label} (${weakest.correct}/${weakest.total}).`,
      ...(attempted < QUIZ_QUESTIONS.length
        ? [`${QUIZ_QUESTIONS.length - attempted} question(s) left unanswered.`]
        : []),
    ],
    suggestions: [
      `Practise 10 timed ${weakest.label.toLowerCase()} questions before your next attempt.`,
      'Attempt every question — there is no negative marking in this round.',
    ],
  };

  saveSessionResult(result);
  return result;
}
