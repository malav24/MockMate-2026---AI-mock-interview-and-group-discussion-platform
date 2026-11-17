import { useEffect, useState } from 'react';

/**
 * Counts how many times the student leaves the session tab.
 * This mirrors the "tab-switch alerts" anti-cheat feature from Phase 2,
 * using the browser's Page Visibility API (works fully in the frontend).
 *
 * @param {boolean} isActive  only count while a session is in progress
 */
export function useTabIntegrity(isActive) {
  const [tabSwitchCount, setTabSwitchCount] = useState(0);

  useEffect(() => {
    if (!isActive) return undefined;
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        setTabSwitchCount((count) => count + 1);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isActive]);

  return tabSwitchCount;
}
