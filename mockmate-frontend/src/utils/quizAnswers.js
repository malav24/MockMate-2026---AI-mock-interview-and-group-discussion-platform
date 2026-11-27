/**
 * Answer helpers shared by the assessment runner, navigator and review page.
 * An answer can be:
 *   MCQ single   → number (option index)
 *   MCQ multi    → number[] (option indices)
 *   Numerical    → string (typed number, fraction or percentage)
 *   Short answer → string
 *   Coding       → { code: string }
 */

/** True when the student has actually provided something for this question. */
export function isAnswerProvided(question, answer) {
  if (answer === null || answer === undefined) return false;
  if (question?.format === 'coding') {
    return Boolean(String(answer?.code ?? answer?.source ?? '').trim());
  }
  if (Array.isArray(answer)) return answer.length > 0;
  if (typeof answer === 'string') return answer.trim().length > 0;
  if (typeof answer === 'object') return Object.keys(answer).length > 0;
  return true;
}

/** Human-readable answer, used in review and result screens. */
export function describeAnswer(question, answer) {
  if (!isAnswerProvided(question, answer)) return 'Not answered';
  if (question?.format === 'mcq') {
    const options = question.options ?? [];
    const indices = Array.isArray(answer) ? answer : [answer];
    return indices
      .filter((index) => Number.isInteger(index) && index >= 0 && index < options.length)
      .map((index) => `${String.fromCharCode(65 + index)}. ${options[index]}`)
      .join(' · ');
  }
  if (question?.format === 'coding') {
    return String(answer?.code ?? answer?.source ?? '');
  }
  return String(answer);
}

/** Default empty answer for a question format. */
export function emptyAnswer(question) {
  if (question?.format === 'coding') return { code: '' };
  if (question?.format === 'mcq' && question?.multiSelect) return [];
  return '';
}
