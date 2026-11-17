/**
 * The laptop entrance plays once per sign-in, per browser tab.
 * sessionStorage is per-tab and is cleared on logout (AuthContext.logout),
 * so the next sign-in sees the entrance again.
 */
const KEY = 'mockmate:dashboard-entrance-seen';

export function hasSeenEntrance() {
  try {
    return window.sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function markEntranceSeen() {
  try {
    window.sessionStorage.setItem(KEY, '1');
  } catch {
    /* storage unavailable (private mode) — the entrance just plays again */
  }
}

export function resetEntrance() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
