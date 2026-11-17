import { lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import MeshGradientFallback from '@/components/three/MeshGradientFallback';
import ThreeErrorBoundary from '@/components/three/ThreeErrorBoundary';
import { useWebGLSupport, usePrefersReducedMotion, useMediaQuery } from '@/hooks/useEnvironment';
import styles from './WorkspaceBackground.module.css';

// The WebGL version is code-split: it only downloads when it will be shown.
const MeshGradientBackground = lazy(() => import('@/components/three/MeshGradientBackground'));

/**
 * WorkspaceBackground — places the interactive mesh gradient BEHIND every
 * student page.
 *
 *  - rendered into <body> through a portal, `position: fixed; z-index: -1`
 *  - `pointer-events: none`, so it can never block a click
 *  - tablet / desktop with WebGL → interactive mesh gradient
 *  - phones or no WebGL          → the CSS version (MeshGradientFallback)
 *  - reduced motion              → one still frame, no mouse light
 */
export default function WorkspaceBackground() {
  const isWebGLSupported = useWebGLSupport();
  const prefersReducedMotion = usePrefersReducedMotion();
  const isLargeScreen = useMediaQuery('(min-width: 641px)');

  return createPortal(
    <div className={styles.layer} aria-hidden="true">
      {isWebGLSupported && isLargeScreen ? (
        <ThreeErrorBoundary fallback={<MeshGradientFallback />}>
          <Suspense fallback={<MeshGradientFallback />}>
            <MeshGradientBackground reducedMotion={prefersReducedMotion} />
          </Suspense>
        </ThreeErrorBoundary>
      ) : (
        <MeshGradientFallback />
      )}
    </div>,
    document.body,
  );
}
