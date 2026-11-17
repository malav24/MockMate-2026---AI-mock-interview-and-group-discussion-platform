import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ThreeErrorBoundary from '@/components/three/ThreeErrorBoundary';
import Loader from '@/components/common/Loader';
import { useDashboardData } from '@/features/dashboard/useDashboardData';
import { useMediaQuery } from '@/hooks/useEnvironment';
import styles from './DashboardEntrance.module.css';

// Three.js + the laptop are code-split: downloaded only for the entrance.
const LaptopScene = lazy(() => import('@/components/three/laptop/LaptopScene'));

/**
 * DashboardEntrance — the interactive 3D laptop shown before the dashboard.
 *
 * It is an overlay ON TOP of the real, already-rendered dashboard page, so
 * when it fades away there is no reload, no remount and no layout jump —
 * the page underneath simply becomes visible and interactive.
 *
 * Phases:
 *   idle      laptop partially closed, floating; hover / click / tap / button
 *   opening   lid springs open around its hinge; the display lights up
 *   zooming   camera flies into the display until it fills the viewport
 *   revealing overlay cross-fades to the real dashboard → onFinish()
 *
 * Accessible: a real "Open my dashboard" button (focused on mount, Enter /
 * Space), "Skip intro" and Escape skip straight to the dashboard, and the
 * page behind is `inert` until the entrance finishes (see DashboardLayout).
 *
 * Failure-safe: if the 3D scene throws (e.g. WebGL context failure), the
 * error boundary skips straight to the dashboard.
 */

const REVEAL_DURATION = 520; // ms — keep in sync with .revealing in the CSS

export default function DashboardEntrance({ reducedMotion, onReveal, onFinish }) {
  const dashboardData = useDashboardData();
  const isTouch = useMediaQuery('(hover: none)');
  const [phase, setPhase] = useState('idle');
  const openButtonRef = useRef(null);
  const stageRef = useRef(null);

  const open = useCallback(() => {
    setPhase((current) => (current === 'idle' ? 'opening' : current));
  }, []);

  const handleOpened = useCallback(() => {
    setPhase((current) => (current === 'opening' ? 'zooming' : current));
  }, []);

  const handleZoomed = useCallback(() => {
    setPhase((current) => (current === 'zooming' ? 'revealing' : current));
  }, []);

  const skip = useCallback(() => setPhase('revealing'), []);

  // Revealing: tell the layout (start the page background), fade, finish.
  useEffect(() => {
    if (phase !== 'revealing') return undefined;
    onReveal?.();
    const timer = window.setTimeout(onFinish, reducedMotion ? 200 : REVEAL_DURATION);
    return () => window.clearTimeout(timer);
  }, [phase, reducedMotion, onReveal, onFinish]);

  // Keyboard: focus the open button; Escape skips the intro.
  useEffect(() => {
    openButtonRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event) => {
      if (event.key === 'Escape') skip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [skip]);

  // Lock page scrolling while the overlay is up.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
      document.body.style.cursor = '';
    };
  }, []);

  const isIdle = phase === 'idle';

  return createPortal(
    <div
      className={`${styles.overlay} ${phase === 'revealing' ? styles.revealing : ''}`}
      data-phase={phase}
      data-testid="dashboard-entrance"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome — open your dashboard"
    >
      <div ref={stageRef} className={styles.stage}>
        <ThreeErrorBoundary fallback={<SkipOnError onError={skip} />}>
          <Suspense fallback={<Loader label="Preparing your workspace…" />}>
            <LaptopScene
              phase={phase}
              dashboardData={dashboardData}
              reducedMotion={reducedMotion}
              portalRef={stageRef}
              onActivate={open}
              onOpened={handleOpened}
              onZoomed={handleZoomed}
            />
          </Suspense>
        </ThreeErrorBoundary>
      </div>

      <header className={`${styles.top} ${isIdle ? '' : styles.hidden}`}>
        <p className={styles.eyebrow}>MockMate</p>
        <h1 className={styles.heading}>Welcome back. Your workspace is ready.</h1>
      </header>

      <div className={`${styles.controls} ${isIdle ? '' : styles.hidden}`}>
        <p className={styles.hint}>{isTouch ? 'Tap the laptop to open it' : 'Click the laptop to open it'}</p>
        <div className={styles.buttons}>
          <button ref={openButtonRef} type="button" className={styles.openButton} onClick={open} disabled={!isIdle}>
            Open my dashboard
          </button>
          <button type="button" className={styles.skipButton} onClick={skip} disabled={!isIdle}>
            Skip intro
          </button>
        </div>
      </div>

      <p className={styles.srStatus} aria-live="polite">
        {phase === 'opening' && 'Opening your dashboard…'}
      </p>
    </div>,
    document.body,
  );
}

/** Error boundary fallback: if 3D fails, go straight to the dashboard. */
function SkipOnError({ onError }) {
  useEffect(() => {
    onError();
  }, [onError]);
  return null;
}
