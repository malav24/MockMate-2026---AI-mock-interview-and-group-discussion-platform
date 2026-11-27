import { USE_MOCK_API, ApiError, mockDelay, request } from './apiClient';
import { QUIZ_QUESTIONS, QUIZ_SECTIONS, QUIZ_DURATION_SECONDS } from '@/data/mockQuiz';
import { QUIZ_CATALOG, getCategoryLabel } from '@/data/quizCatalog';
import { getResultById, saveSessionResult } from './analyticsService';
import { readStorage, writeStorage, removeStorage, STORAGE_KEYS } from '@/utils/storage';
import { isAnswerProvided } from '@/utils/quizAnswers';

/**
 * Quiz service — the only network path for the assessment engine.
 *
 * Live endpoints (FastAPI):
 *   GET  /quizzes/catalog
 *   GET  /quizzes/aptitude                 (legacy curated round)
 *   POST /quizzes/generate
 *   GET  /quizzes/{id}
 *   POST /quizzes/{id}/submit
 *   GET  /quizzes/{id}/result
 *   GET  /quizzes/{id}/review
 *   GET  /quizzes/history
 *   GET  /quizzes/analytics
 *   POST /quizzes/{id}/retry
 *
 * Offline mode (VITE_USE_MOCK_API=true) reproduces the aptitude MCQ round
 * locally. Programming/technical generation and AI grading are reported as
 * unavailable — never simulated with invented marks.
 */

/* ------------------------------------------------------------------ offline store */

function getOfflineAttempts() {
  return readStorage(STORAGE_KEYS.quizAttempts, {}) ?? {};
}

function saveOfflineAttempt(attempt) {
  const attempts = getOfflineAttempts();
  attempts[attempt.quizId] = attempt;
  writeStorage(STORAGE_KEYS.quizAttempts, attempts);
  return attempt;
}

function draftKey(quizId) {
  return `${STORAGE_KEYS.quizDraftPrefix}${quizId}`;
}

/** Resume-safe draft: answers + current question, scoped to one attempt. */
export function getQuizDraft(quizId) {
  return readStorage(draftKey(quizId), null);
}

export function saveQuizDraft(quizId, draft) {
  writeStorage(draftKey(quizId), { ...draft, savedAt: new Date().toISOString() });
}

export function clearQuizDraft(quizId) {
  removeStorage(draftKey(quizId));
}

/* ------------------------------------------------------------------ helpers */

function _remainingSeconds(attempt) {
  if (!attempt.expiresAt) return Number(attempt.durationSeconds ?? 0);
  return Math.max(0, Math.round((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000));
}

function _attemptPayload(attempt) {
  return {
    quizId: attempt.quizId,
    status: attempt.status,
    category: attempt.category,
    categories: attempt.categories,
    config: attempt.config,
    durationSeconds: attempt.durationSeconds,
    remainingSeconds: _remainingSeconds(attempt),
    expired: _remainingSeconds(attempt) <= 0,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    questions: attempt.questions,
    generation: attempt.generation,
    resultId: attempt.resultId,
    score: attempt.score,
    maxScore: attempt.maxScore,
    capabilities: {
      shortAnswerEvaluation: false,
      codingEvaluation: false,
    },
    legacy: Boolean(attempt.legacy),
  };
}

function _sameSet(left, right) {
  const a = new Set(Array.isArray(left) ? left : []);
  const b = new Set(Array.isArray(right) ? right : []);
  if (a.size !== b.size) return false;
  for (const value of a) if (!b.has(value)) return false;
  return true;
}

function _parseNumber(value) {
  if (typeof value === 'number') return value;
  const text = String(value ?? '').trim().replace(/,/g, '').replace(/[₹$€£]/g, '');
  if (!text) return null;
  const fraction = text.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/);
  if (fraction && Number(fraction[2]) !== 0) return Number(fraction[1]) / Number(fraction[2]);
  const percent = text.includes('%');
  const match = text.match(/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
  if (!match) return null;
  const number = Number(match[0]);
  return percent ? number / 100 : number;
}

function _assignPoints(count) {
  const base = Math.floor(100 / count);
  const remainder = 100 % count;
  return Array.from({ length: count }, (_, index) => base + (index < remainder ? 1 : 0));
}

function _sectionLabel(key) {
  return QUIZ_CATALOG.categories.find((category) => category.id === key)?.label ?? key;
}

/* ------------------------------------------------------------------ catalogue */

export async function getQuizCatalog() {
  if (!USE_MOCK_API) return request('/quizzes/catalog');
  await mockDelay(150);
  return {
    ...QUIZ_CATALOG,
    capabilities: {
      gemini: false,
      shortAnswerEvaluation: false,
      codingEvaluation: false,
      sandbox: { provider: 'none', available: false, reason: 'Offline demo mode.' },
      offline: true,
    },
  };
}

/* ------------------------------------------------------------------ legacy round */

/** The original curated 10-question aptitude round (kept for existing links). */
export async function getQuiz() {
  if (!USE_MOCK_API) {
    const data = await request('/quizzes/aptitude');
    return { ...data, legacy: true };
  }
  await mockDelay(300);

  const quizId = `quiz-${Date.now()}`;
  const points = _assignPoints(QUIZ_QUESTIONS.length);
  const questions = QUIZ_QUESTIONS.map((item, index) => ({
    id: `q${index + 1}`,
    section: item.section,
    category: 'aptitude',
    topic: QUIZ_SECTIONS[item.section] ?? 'Quantitative',
    subtopic: null,
    difficulty: 'medium',
    format: 'mcq',
    text: item.text,
    options: [...item.options],
    multiSelect: false,
    points: points[index],
  }));
  const answerKey = QUIZ_QUESTIONS.map((item, index) => ({
    id: `q${index + 1}`,
    format: 'mcq',
    multiSelect: false,
    correctIndex: item.answerIndex,
    correctIndices: [],
    explanation: `The correct answer is “${item.options[item.answerIndex]}”.`,
  }));

  saveOfflineAttempt({
    quizId,
    category: 'aptitude',
    categories: ['aptitude'],
    config: {
      category: 'aptitude',
      categories: ['aptitude'],
      questionCount: questions.length,
      difficulty: 'mixed',
      formats: ['mcq'],
      language: 'python',
      basis: 'general',
      durationSeconds: QUIZ_DURATION_SECONDS,
    },
    questions,
    answerKey,
    generation: {
      engine: 'curated_bank',
      model: null,
      verified: true,
      attempts: 0,
      requested: questions.length,
      generated: questions.length,
      warnings: [],
    },
    status: 'in_progress',
    score: 0,
    maxScore: 100,
    durationSeconds: QUIZ_DURATION_SECONDS,
    startedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + QUIZ_DURATION_SECONDS * 1000).toISOString(),
    legacy: true,
  });

  return { quizId, durationSeconds: QUIZ_DURATION_SECONDS, questions, legacy: true };
}

/* ------------------------------------------------------------------ generation */

export async function generateQuiz(config) {
  if (!USE_MOCK_API) {
    return request('/quizzes/generate', { method: 'POST', body: config });
  }
  await mockDelay(900);

  const categories = config.categories?.length ? config.categories : [config.category ?? 'aptitude'];
  const formats = config.formats?.length ? config.formats : ['mcq'];
  const unsupportedCategory = categories.find((category) => category !== 'aptitude');
  if (unsupportedCategory) {
    throw new ApiError(
      `${getCategoryLabel(unsupportedCategory)} quizzes are generated by Gemini. Offline demo mode only includes the aptitude bank — turn off VITE_USE_MOCK_API and configure GEMINI_API_KEY on the server.`,
      503,
    );
  }
  if (formats.some((format) => format !== 'mcq')) {
    throw new ApiError(
      'Offline demo mode only includes multiple-choice aptitude questions. Numerical, written and coding questions need the live backend with Gemini.',
      503,
    );
  }

  const requested = Math.min(
    QUIZ_CATALOG.limits.maxQuestions,
    Math.max(QUIZ_CATALOG.limits.minQuestions, Number(config.questionCount) || 10),
  );
  const selected = QUIZ_QUESTIONS.slice(0, Math.min(requested, QUIZ_QUESTIONS.length));
  const points = _assignPoints(selected.length);
  const quizId = `quiz-${Date.now()}`;

  const questions = selected.map((item, index) => ({
    id: `q${index + 1}`,
    section: item.section,
    category: 'aptitude',
    topic: QUIZ_SECTIONS[item.section] ?? 'Quantitative',
    subtopic: null,
    difficulty: 'medium',
    format: 'mcq',
    text: item.text,
    options: [...item.options],
    multiSelect: false,
    points: points[index],
  }));
  const answerKey = selected.map((item, index) => ({
    id: `q${index + 1}`,
    format: 'mcq',
    multiSelect: false,
    correctIndex: item.answerIndex,
    correctIndices: [],
    explanation: `The correct answer is “${item.options[item.answerIndex]}”.`,
  }));

  const durationSeconds = Number(config.durationSeconds) || QUIZ_DURATION_SECONDS;
  const warnings = ['Gemini is not configured, so this attempt uses the curated aptitude bank.'];
  if (requested > selected.length) {
    warnings.push(`The curated bank has ${selected.length} questions, fewer than the ${requested} requested.`);
  }

  const attempt = saveOfflineAttempt({
    quizId,
    category: 'aptitude',
    categories: ['aptitude'],
    config: {
      ...config,
      category: 'aptitude',
      categories: ['aptitude'],
      questionCount: selected.length,
      formats: ['mcq'],
      durationSeconds,
    },
    questions,
    answerKey,
    generation: {
      engine: 'fallback_bank',
      model: null,
      verified: true,
      attempts: 0,
      requested,
      generated: selected.length,
      warnings,
      resumeUsed: false,
      categories: ['aptitude'],
      topics: config.topics ?? [],
    },
    status: 'in_progress',
    score: 0,
    maxScore: 100,
    durationSeconds,
    startedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + durationSeconds * 1000).toISOString(),
  });
  return _attemptPayload(attempt);
}

/* ------------------------------------------------------------------ attempt */

export async function getQuizAttempt(quizId) {
  if (!USE_MOCK_API) {
    const data = await request(`/quizzes/${quizId}`);
    return { ...data, legacy: Boolean(data.legacy) };
  }
  await mockDelay(200);
  const attempt = getOfflineAttempts()[quizId];
  if (!attempt) throw new ApiError('Quiz not found.', 404);
  return _attemptPayload(attempt);
}

/* ------------------------------------------------------------------ evaluation */

function _evaluateOffline(attempt, answers) {
  const keyById = Object.fromEntries((attempt.answerKey ?? []).map((key) => [key.id, key]));
  const results = attempt.questions.map((question) => {
    const key = keyById[question.id] ?? {};
    const answer = answers?.[question.id];
    const points = Number(question.points ?? 0);
    const entry = {
      id: question.id,
      format: question.format,
      category: question.category,
      topic: question.topic,
      difficulty: question.difficulty,
      points,
      earnedPoints: 0,
      status: 'unanswered',
      userAnswer: answer,
      feedback: [],
      tests: [],
      evaluationNote: null,
    };
    if (!isAnswerProvided(question, answer)) return entry;

    if (question.format === 'mcq') {
      const correct = question.multiSelect
        ? _sameSet(answer, key.correctIndices)
        : Number(answer) === Number(key.correctIndex);
      entry.status = correct ? 'correct' : 'incorrect';
      entry.earnedPoints = correct ? points : 0;
      return entry;
    }
    if (question.format === 'numerical') {
      const expected = _parseNumber(key.correctAnswer);
      const actual = _parseNumber(answer);
      const tolerance = Math.abs(Number(key.tolerance ?? 0));
      const correct =
        expected !== null && actual !== null && Math.abs(actual - expected) <= Math.max(tolerance, 1e-6);
      entry.status = correct ? 'correct' : 'incorrect';
      entry.earnedPoints = correct ? points : 0;
      return entry;
    }
    entry.status = 'not_evaluated';
    entry.evaluationNote =
      question.format === 'coding'
        ? 'Offline demo mode cannot run code. Configure the isolated sandbox on the server to score coding questions.'
        : 'Offline demo mode cannot grade written answers. Configure Gemini on the server to score them.';
    return entry;
  });

  const counts = { correct: 0, partial: 0, incorrect: 0, unanswered: 0, not_evaluated: 0 };
  let earnedPoints = 0;
  let evaluatedPoints = 0;
  let totalPoints = 0;
  const groups = {};

  results.forEach((result) => {
    counts[result.status] += 1;
    earnedPoints += result.earnedPoints;
    totalPoints += result.points;
    if (result.status !== 'not_evaluated') evaluatedPoints += result.points;
    const key = result.category ?? 'other';
    groups[key] ??= { key, label: _sectionLabel(key), correct: 0, total: 0, earnedPoints: 0, totalPoints: 0, evaluatedPoints: 0 };
    groups[key].total += 1;
    groups[key].earnedPoints += result.earnedPoints;
    groups[key].totalPoints += result.points;
    if (result.status !== 'not_evaluated') groups[key].evaluatedPoints += result.points;
    if (result.status === 'correct') groups[key].correct += 1;
  });

  const sections = Object.values(groups).map((section) => ({
    ...section,
    score: Math.round(section.earnedPoints * 10) / 10,
    maxScore: Math.round(section.totalPoints * 10) / 10,
  }));
  const answered = attempt.questions.filter((question) =>
    isAnswerProvided(question, answers?.[question.id]),
  ).length;

  return {
    questions: results,
    sections,
    topics: sections,
    engines: { mcq: 'deterministic', numerical: 'normalised' },
    summary: {
      questionCount: attempt.questions.length,
      answered,
      correct: counts.correct,
      partial: counts.partial,
      incorrect: counts.incorrect,
      unanswered: counts.unanswered,
      notEvaluated: counts.not_evaluated,
      earnedPoints,
      evaluatedPoints,
      totalPoints,
      scorePercent: evaluatedPoints ? Math.round((earnedPoints / evaluatedPoints) * 1000) / 10 : 0,
      evaluationStatus: counts.not_evaluated
        ? evaluatedPoints
          ? 'partial'
          : 'unavailable'
        : 'complete',
      sections,
      topics: sections,
    },
  };
}

function _feedbackFromSections(sections, summary) {
  const ranked = [...sections]
    .filter((section) => section.evaluatedPoints > 0)
    .sort(
      (a, b) =>
        a.earnedPoints / a.evaluatedPoints - b.earnedPoints / b.evaluatedPoints,
    );
  const strengths = [];
  const improvements = [];
  const suggestions = [];
  if (ranked.length) {
    const best = ranked.at(-1);
    const worst = ranked[0];
    if (best.earnedPoints / best.evaluatedPoints >= 0.6) {
      strengths.push(`Strongest area: ${best.label}.`);
    }
    if (worst.earnedPoints / worst.evaluatedPoints < 0.6) {
      improvements.push(`Focus next on ${worst.label}.`);
      suggestions.push(`Revise the core ${worst.label} topics and retry a short focused set.`);
    }
  }
  if (summary.correct) strengths.push(`${summary.correct} of ${summary.questionCount} questions were correct.`);
  if (summary.unanswered) {
    improvements.push(`${summary.unanswered} question(s) were left unanswered and scored zero.`);
    suggestions.push('Attempt every question — there is no negative marking in this assessment.');
  }
  if (summary.notEvaluated) {
    improvements.push(
      `${summary.notEvaluated} question(s) could not be evaluated and were excluded from the score.`,
    );
  }
  return {
    strengths: strengths.length ? strengths : ['You completed the assessment — use the review to plan the next set.'],
    improvements: improvements.length ? improvements : ['Keep practising under the same time limit to build speed.'],
    suggestions: suggestions.length ? suggestions : ['Retry with a harder difficulty once you are comfortable.'],
  };
}

function _buildOfflineResult(attempt, evaluation, durationSeconds, domainId) {
  const summary = evaluation.summary;
  const feedback = _feedbackFromSections(evaluation.sections, summary);
  const labels = (attempt.categories ?? ['aptitude']).map(_sectionLabel);
  return {
    id: `r-${Date.now()}`,
    mode: 'quiz',
    title: `AI Quiz — ${labels.join(' & ')}`,
    domainId: domainId || 'computer-science',
    date: new Date().toISOString(),
    durationSeconds,
    status: summary.answered >= summary.questionCount ? 'completed' : 'incomplete',
    details: {
      questionCount: summary.questionCount,
      attempted: summary.answered,
      correct: summary.correct,
      partial: summary.partial,
      category: attempt.category,
      categories: attempt.categories,
      categoryLabels: labels,
      difficulty: (attempt.config?.difficulty ?? 'mixed').replace(/^./, (c) => c.toUpperCase()),
      topics: attempt.config?.topics ?? [],
      quizId: attempt.quizId,
      scorePercent: summary.scorePercent,
      evaluationStatus: summary.evaluationStatus,
      notEvaluated: summary.notEvaluated,
      generationEngine: attempt.generation?.engine,
      warnings: attempt.generation?.warnings ?? [],
      sandboxAvailable: false,
      shortAnswerAvailable: false,
    },
    sectionScores: evaluation.sections,
    strengths: feedback.strengths,
    improvements: feedback.improvements,
    suggestions: feedback.suggestions,
  };
}

export async function submitQuiz({ quizId, answers, durationSeconds, domainId }) {
  if (!USE_MOCK_API) {
    return request(`/quizzes/${quizId}/submit`, {
      method: 'POST',
      body: { answers, durationSeconds },
    });
  }
  await mockDelay(900);
  const attempts = getOfflineAttempts();
  const attempt = attempts[quizId];
  if (!attempt) throw new ApiError('Quiz not found.', 404);

  // Idempotent: a duplicate submission returns the original scorecard.
  if (attempt.resultId) {
    const existing = await getResultById(attempt.resultId);
    if (existing) return existing;
  }

  const evaluation = _evaluateOffline(attempt, answers);
  const elapsed = Number(durationSeconds) || attempt.durationSeconds || 0;
  const result = _buildOfflineResult(attempt, evaluation, elapsed, domainId);

  saveSessionResult(result);
  attempt.status = result.status;
  attempt.evaluation = evaluation;
  attempt.score = evaluation.summary.scorePercent;
  attempt.maxScore = 100;
  attempt.submittedAt = new Date().toISOString();
  attempt.resultId = result.id;
  attempts[quizId] = attempt;
  writeStorage(STORAGE_KEYS.quizAttempts, attempts);
  clearQuizDraft(quizId);
  return result;
}

/* ------------------------------------------------------------------ result & review */

export async function getQuizResult(quizId) {
  if (!USE_MOCK_API) return request(`/quizzes/${quizId}/result`);
  await mockDelay(200);
  const attempt = getOfflineAttempts()[quizId];
  if (!attempt) throw new ApiError('Quiz not found.', 404);
  if (!attempt.resultId) throw new ApiError('Submit the assessment before opening the result.', 409);
  return getResultById(attempt.resultId);
}

export async function getQuizReview(quizId) {
  if (!USE_MOCK_API) return request(`/quizzes/${quizId}/review`);
  await mockDelay(200);
  const attempt = getOfflineAttempts()[quizId];
  if (!attempt) throw new ApiError('Quiz not found.', 404);
  if (!attempt.resultId) throw new ApiError('Submit the assessment before opening the review.', 409);

  const keyById = Object.fromEntries((attempt.answerKey ?? []).map((key) => [key.id, key]));
  const resultById = Object.fromEntries((attempt.evaluation?.questions ?? []).map((item) => [item.id, item]));
  const questions = attempt.questions.map((question) => {
    const key = keyById[question.id] ?? {};
    const result = resultById[question.id] ?? {};
    return {
      ...question,
      userAnswer: result.userAnswer,
      status: result.status ?? 'unanswered',
      earnedPoints: result.earnedPoints ?? 0,
      explanation: key.explanation,
      evaluationNote: result.evaluationNote,
      criteriaFeedback: result.feedback ?? [],
      tests: result.tests ?? [],
      correctIndex: key.correctIndex,
      correctIndices: key.correctIndices ?? [],
      correctAnswer:
        question.format === 'mcq'
          ? question.multiSelect
            ? (key.correctIndices ?? []).map((index) => question.options[index])
            : question.options?.[key.correctIndex]
          : key.correctAnswer ?? key.modelAnswer,
    };
  });

  return {
    quizId,
    resultId: attempt.resultId,
    title: `AI Quiz — ${(attempt.categories ?? ['aptitude']).map(_sectionLabel).join(' & ')}`,
    status: attempt.status,
    score: attempt.score,
    maxScore: 100,
    date: attempt.submittedAt,
    evaluation: {
      summary: attempt.evaluation?.summary ?? {},
      engines: attempt.evaluation?.engines ?? {},
      sections: attempt.evaluation?.sections ?? [],
      topics: attempt.evaluation?.topics ?? [],
    },
    questions,
  };
}

/* ------------------------------------------------------------------ history & analytics */

export async function getQuizHistory() {
  if (!USE_MOCK_API) return request('/quizzes/history');
  await mockDelay(200);
  return Object.values(getOfflineAttempts())
    .filter((attempt) => attempt.resultId)
    .sort((a, b) => new Date(b.submittedAt ?? 0) - new Date(a.submittedAt ?? 0))
    .map((attempt) => ({
      id: attempt.quizId,
      quizId: attempt.quizId,
      resultId: attempt.resultId,
      title: `AI Quiz — ${(attempt.categories ?? ['aptitude']).map(_sectionLabel).join(' & ')}`,
      category: attempt.category,
      categories: attempt.categories,
      date: attempt.submittedAt,
      status: attempt.status,
      score: attempt.score,
      maxScore: 100,
      questionCount: attempt.questions.length,
      answered: attempt.evaluation?.summary?.answered ?? 0,
      evaluationStatus: attempt.evaluation?.summary?.evaluationStatus ?? 'complete',
      difficulty: (attempt.config?.difficulty ?? 'mixed').replace(/^./, (c) => c.toUpperCase()),
      topics: attempt.config?.topics ?? [],
    }));
}

export async function getQuizAnalytics() {
  if (!USE_MOCK_API) return request('/quizzes/analytics');
  await mockDelay(250);

  const attempts = Object.values(getOfflineAttempts()).filter((attempt) => attempt.resultId);
  const byCategory = {};
  const byTopic = {};
  const byDifficulty = {};
  const evaluation = { complete: 0, partial: 0, unavailable: 0 };
  let totalQuestions = 0;
  let totalAnswered = 0;
  let totalCorrect = 0;

  attempts.forEach((attempt) => {
    const summary = attempt.evaluation?.summary ?? {};
    totalQuestions += summary.questionCount ?? 0;
    totalAnswered += summary.answered ?? 0;
    totalCorrect += summary.correct ?? 0;
    evaluation[summary.evaluationStatus ?? 'unavailable'] =
      (evaluation[summary.evaluationStatus ?? 'unavailable'] ?? 0) + 1;

    (attempt.evaluation?.sections ?? []).forEach((section) => {
      byCategory[section.key] ??= {
        key: section.key,
        label: section.label,
        attempts: 0,
        questions: 0,
        correct: 0,
        earnedPoints: 0,
        evaluatedPoints: 0,
      };
      const entry = byCategory[section.key];
      entry.attempts += 1;
      entry.questions += section.total;
      entry.correct += section.correct;
      entry.earnedPoints += section.earnedPoints;
      entry.evaluatedPoints += section.evaluatedPoints;
    });
  });

  const finish = (entries) =>
    Object.values(entries).map((entry) => ({
      ...entry,
      averageScore: entry.evaluatedPoints
        ? Math.round((entry.earnedPoints / entry.evaluatedPoints) * 1000) / 10
        : 0,
      correctRate: entry.questions ? Math.round((entry.correct / entry.questions) * 1000) / 10 : 0,
    }));

  const scores = attempts.map((attempt) => Number(attempt.score) || 0);
  return {
    attempts: attempts.length,
    averageScore: scores.length ? Math.round((scores.reduce((sum, value) => sum + value, 0) / scores.length) * 10) / 10 : 0,
    bestScore: scores.length ? Math.max(...scores) : 0,
    totalQuestions,
    totalAnswered,
    totalCorrect,
    correctRate: totalQuestions ? Math.round((totalCorrect / totalQuestions) * 1000) / 10 : 0,
    byCategory: finish(byCategory),
    byTopic: finish(byTopic),
    byDifficulty: finish(byDifficulty),
    evaluation,
    trend: attempts.slice(-12).map((attempt) => ({
      date: attempt.submittedAt,
      score: Number(attempt.score) || 0,
      title: `AI Quiz — ${(attempt.categories ?? ['aptitude']).map(_sectionLabel).join(' & ')}`,
      quizId: attempt.quizId,
    })),
  };
}

/* ------------------------------------------------------------------ retry */

export async function retryQuiz(quizId) {
  if (!USE_MOCK_API) return request(`/quizzes/${quizId}/retry`, { method: 'POST' });
  await mockDelay(800);
  const attempt = getOfflineAttempts()[quizId];
  if (!attempt) throw new ApiError('Quiz not found.', 404);
  return generateQuiz(attempt.config ?? { categories: ['aptitude'], questionCount: 10 });
}
