import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

/**
 * Login and sign-up are only for visitors.
 * Once a student is signed in they are sent on — to the page chosen at
 * login/sign-up (redirectPath), or to the dashboard by default.
 */
export default function GuestRoute() {
  const { isAuthenticated, isCheckingSession, redirectPath } = useAuth();
  if (isCheckingSession) return null;
  return isAuthenticated ? <Navigate to={redirectPath ?? '/dashboard'} replace /> : <Outlet />;
}
