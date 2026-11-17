import { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';

/**
 * Applies the student's "Reduce animations" preference to the whole page
 * (see the html[data-reduce-motion] rule in global.css).
 */
function PreferenceEffects() {
  const { user } = useAuth();
  const reduceMotion = Boolean(user?.preferences?.reduceMotion);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = String(reduceMotion);
  }, [reduceMotion]);

  return null;
}

/**
 * Global providers used by every page:
 *  - MotionConfig: all Framer Motion animations respect the OS
 *    "reduce motion" setting automatically.
 *  - AuthProvider: the logged-in student (mock authentication).
 *  - ToastProvider: small success / error notifications.
 */
export default function AppProviders({ children }) {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <PreferenceEffects />
        <ToastProvider>{children}</ToastProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
