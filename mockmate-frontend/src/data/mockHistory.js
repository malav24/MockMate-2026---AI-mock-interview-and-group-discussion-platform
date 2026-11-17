import { MOCK_RESULTS } from './mockResults';
import { calculateTotalScore } from '@/utils/scoring';

/**
 * History rows shown on the History page and the dashboard.
 * Derived from MOCK_RESULTS so a history row and its report never disagree.
 */
export function toHistoryItem(result) {
  return {
    id: result.id,
    date: result.date,
    mode: result.mode,
    domainId: result.domainId,
    durationSeconds: result.durationSeconds,
    score: calculateTotalScore(result),
    status: result.status,
  };
}

export const MOCK_HISTORY = MOCK_RESULTS.map(toHistoryItem);
