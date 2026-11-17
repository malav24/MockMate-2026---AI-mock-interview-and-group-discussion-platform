import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authService from '@/services/authService';
import { resetEntrance } from '@/features/dashboard-entrance/entranceSession';

/**
 * AuthContext keeps track of the logged-in student.
 * Pages call useAuth() to read `user` or to log in / out.
 * All actual auth work is delegated to authService.
 *
 * `redirectPath` tells GuestRoute where to send the student right after
 * they sign in (e.g. back to the page they originally wanted, or to the
 * resume step after sign-up). GuestRoute is the only place that redirects,
 * which avoids two navigations competing with each other.
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // Live mode: a session is only restored after the server confirms the
  // token (GET /users/me). Until then `isCheckingSession` is true and the
  // protected pages wait. Offline mode restores the demo session directly.
  const [user, setUser] = useState(() => authService.getStoredSession());
  const [isCheckingSession, setIsCheckingSession] = useState(() => authService.hasSessionToken());
  const [redirectPath, setRedirectPath] = useState(null);

  useEffect(() => {
    if (!authService.hasSessionToken()) return undefined;
    let cancelled = false;
    authService.restoreSession().then((serverUser) => {
      if (cancelled) return;
      setUser(serverUser);
      setIsCheckingSession(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Logs in, then GuestRoute moves the student to `nextPath`. */
  const login = useCallback(async (credentials, nextPath = '/dashboard') => {
    const loggedInUser = await authService.login(credentials);
    setRedirectPath(nextPath);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  /** Creates the account only; the student is signed in by startSession(). */
  const register = useCallback((details) => authService.register(details), []);

  /**
   * Signs in a freshly registered student, optionally saving extra changes
   * (e.g. faceRegistered: true) at the same time.
   */
  const startSession = useCallback(async (account, changes = {}, nextPath = '/dashboard') => {
    const sessionUser = Object.keys(changes).length
      ? await authService.updateProfile(account, changes)
      : await authService.startSession(account);
    setRedirectPath(nextPath);
    setUser(sessionUser);
    return sessionUser;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    resetEntrance(); // the 3D laptop entrance plays again on next sign-in
    setRedirectPath(null);
    setUser(null);
  }, []);

  const updateUser = useCallback(
    async (changes) => {
      const updatedUser = await authService.updateProfile(user, changes);
      setUser(updatedUser);
      return updatedUser;
    },
    [user],
  );

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isCheckingSession,
      redirectPath,
      login,
      register,
      startSession,
      logout,
      updateUser,
    }),
    [user, isCheckingSession, redirectPath, login, register, startSession, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Hook to access the auth state from any component. */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
