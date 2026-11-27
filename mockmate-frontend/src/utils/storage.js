/**
 * Safe wrappers around localStorage.
 * In this frontend-only phase, localStorage acts as a tiny "mock database"
 * so data (login, resume status, new sessions) survives a page refresh.
 * Every call is wrapped in try/catch because storage can be unavailable
 * (private browsing, blocked cookies) and that must never crash the app.
 */

const KEY_PREFIX = 'mockmate:';

export const STORAGE_KEYS = {
  authUser: 'auth-user',
  registeredUsers: 'registered-users',
  resume: 'resume',
  sessionResults: 'session-results',
  // Dynamic quiz engine (offline mode + resume-safe drafts in live mode).
  quizAttempts: 'quiz-attempts',
  quizDraftPrefix: 'quiz-draft:',
};

export function readStorage(key, fallbackValue = null) {
  try {
    const rawValue = window.localStorage.getItem(KEY_PREFIX + key);
    return rawValue === null ? fallbackValue : JSON.parse(rawValue);
  } catch {
    return fallbackValue;
  }
}

export function writeStorage(key, value) {
  try {
    window.localStorage.setItem(KEY_PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage unavailable — the app keeps working with in-memory state.
  }
}

export function removeStorage(key) {
  try {
    window.localStorage.removeItem(KEY_PREFIX + key);
  } catch {
    // Ignore — nothing to remove.
  }
}

/** Suffixes of all stored keys that start with `prefix` (for draft lists). */
export function listStorageKeys(prefix) {
  try {
    const start = KEY_PREFIX + prefix;
    return Object.keys(window.localStorage)
      .filter((key) => key.startsWith(start))
      .map((key) => key.slice(start.length));
  } catch {
    return [];
  }
}
