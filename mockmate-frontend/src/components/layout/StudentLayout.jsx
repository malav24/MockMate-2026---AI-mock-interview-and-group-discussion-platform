import { Suspense, useCallback, useEffect, useState } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import StudentNavbar from './StudentNavbar';
import Sidebar from './Sidebar';
import WorkspaceBackground from './WorkspaceBackground';
import Loader from '@/components/common/Loader';
import DashboardEntrance from '@/features/dashboard-entrance/DashboardEntrance';
import { hasSeenEntrance, markEntranceSeen } from '@/features/dashboard-entrance/entranceSession';
import { useWebGLSupport, usePrefersReducedMotion, useMediaQuery } from '@/hooks/useEnvironment';
import styles from './StudentLayout.module.css';

/**
 * StudentLayout — the shell of every logged-in student page
 * (Dashboard, Resume, Practise, Interview setup, History, Profile, Results).
 *
 *  - Interactive mesh-gradient background (WorkspaceBackground)
 *  - Floating glass navbar with the sidebar toggle (StudentNavbar)
 *  - Navigation sidebar — closed by default, opened with the toggle
 *  - The 3D laptop entrance, once per sign-in, on the Dashboard
 *
 * Live sessions (interview, group discussion, quiz) use SessionLayout
 * instead, so nothing distracts the student while they are being assessed.
 */
export default function StudentLayout() {
  const { pathname } = useLocation();
  const isWideScreen = useMediaQuery('(min-width: 1200px)');
  const isWebGLSupported = useWebGLSupport();
  const prefersReducedMotion = usePrefersReducedMotion();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const toggleSidebar = useCallback(() => setIsSidebarOpen((open) => !open), []);
  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);

  // Where the sidebar covers the content, close it after navigating.
  useEffect(() => {
    if (!isWideScreen) setIsSidebarOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- react to navigation only
  }, [pathname]);

  // Escape closes the sidebar.
  useEffect(() => {
    if (!isSidebarOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setIsSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSidebarOpen]);

  // Dashboard entrance (3D laptop): once per sign-in, needs WebGL.
  const [showEntrance, setShowEntrance] = useState(() => !hasSeenEntrance());
  const [isBackgroundReady, setIsBackgroundReady] = useState(() => hasSeenEntrance());
  const isEntranceActive = showEntrance && isWebGLSupported && pathname === '/dashboard';
  const handleReveal = useCallback(() => setIsBackgroundReady(true), []);
  const handleFinish = useCallback(() => {
    markEntranceSeen();
    setShowEntrance(false);
  }, []);

  const isPushingContent = isSidebarOpen && isWideScreen;

  return (
    <div className={styles.layout}>
      {(isBackgroundReady || !isEntranceActive) && <WorkspaceBackground />}

      <div inert={isEntranceActive || undefined}>
        <StudentNavbar isSidebarOpen={isSidebarOpen} onToggleSidebar={toggleSidebar} />
        <Sidebar isOpen={isSidebarOpen} onClose={closeSidebar} />
        <main
          id="main-content"
          className={`${styles.main} ${isPushingContent ? styles.withSidebar : ''}`}
          data-print="main"
        >
          <div className={styles.content}>
            <Suspense fallback={<Loader fullPage />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>

      {isEntranceActive && (
        <DashboardEntrance reducedMotion={prefersReducedMotion} onReveal={handleReveal} onFinish={handleFinish} />
      )}
      <ScrollRestoration />
    </div>
  );
}
