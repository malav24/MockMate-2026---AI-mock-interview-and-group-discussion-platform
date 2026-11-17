import { lazy, Suspense } from 'react';
import ThreeErrorBoundary from '@/components/three/ThreeErrorBoundary';
import { useWebGLSupport, usePrefersReducedMotion } from '@/hooks/useEnvironment';
import styles from './NavbarEmblem.module.css';

const NavbarEmblemScene = lazy(() => import('@/components/three/NavbarEmblemScene'));

/** Static emblem: a mic and waveform bars in CSS (no WebGL needed). */
function StaticEmblem() {
  return (
    <span className={styles.static}>
      <span className={styles.mic} />
      {[0.4, 0.7, 1, 0.75, 0.45].map((height, index) => (
        <span key={index} className={styles.bar} style={{ height: `${height * 100}%` }} />
      ))}
    </span>
  );
}

/**
 * The small brand emblem shown beside the MockMate logo in the navbar.
 * Decorative only (hidden from screen readers, never clickable).
 */
export default function NavbarEmblem({ isActive }) {
  const isWebGLSupported = useWebGLSupport();
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <span className={styles.emblem} aria-hidden="true">
      {isWebGLSupported ? (
        <ThreeErrorBoundary fallback={<StaticEmblem />}>
          <Suspense fallback={<StaticEmblem />}>
            <NavbarEmblemScene isActive={isActive} reducedMotion={prefersReducedMotion} />
          </Suspense>
        </ThreeErrorBoundary>
      ) : (
        <StaticEmblem />
      )}
    </span>
  );
}
