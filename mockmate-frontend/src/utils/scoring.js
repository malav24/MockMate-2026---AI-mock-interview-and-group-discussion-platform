import { SCORING_RUBRIC } from '@/data/scoringRubric';

/** Points awarded per correct quiz answer (10 questions → 100 points). */
export const QUIZ_POINTS_PER_QUESTION = 10;

/**
 * Builds the Content / Delivery / Presence breakdown for an interview or
 * group-discussion result, using the rubric weights.
 * Returns: [{ key, label, score, maxPoints, description, criteria: [...] }]
 */
function buildRubricComponents(criteriaScores) {
  return Object.entries(SCORING_RUBRIC).map(([componentKey, component]) => {
    const criteria = component.criteria.map((criterion) => ({
      ...criterion,
      score: criteriaScores[criterion.key] ?? 0,
    }));
    const score = criteria.reduce((sum, criterion) => sum + criterion.score, 0);
    return {
      key: componentKey,
      label: component.label,
      description: component.description,
      maxPoints: component.maxPoints,
      score,
      criteria,
    };
  });
}

/** Builds one breakdown row per quiz section. */
function buildQuizComponents(sectionScores) {
  return sectionScores.map((section) => ({
    key: section.key,
    label: section.label,
    description: `${section.correct} of ${section.total} questions correct`,
    maxPoints: section.total * QUIZ_POINTS_PER_QUESTION,
    score: section.correct * QUIZ_POINTS_PER_QUESTION,
    criteria: [],
  }));
}

/** Returns the score components for any result type. */
export function getScoreComponents(result) {
  if (result.mode === 'quiz') {
    return buildQuizComponents(result.sectionScores ?? []);
  }
  return buildRubricComponents(result.criteriaScores ?? {});
}

/** Total score out of 100 — always the sum of the components. */
export function calculateTotalScore(result) {
  return getScoreComponents(result).reduce((sum, component) => sum + component.score, 0);
}
