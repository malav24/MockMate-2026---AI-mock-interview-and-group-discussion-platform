import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useContextBridge } from 'its-fine';
import DashboardContent from '@/features/dashboard/DashboardContent';
import { SCREEN, SCREEN_ASPECT } from './laptopDimensions';
import { screenPowerForAngle } from './LaptopAnimation';
import styles from './DashboardScreen.module.css';

/**
 * DashboardScreen — the REAL dashboard (DashboardContent, the same
 * component the /dashboard page renders) displayed on the laptop's screen.
 *
 * It is DOM, not a screenshot: drei's <Html transform> places a DOM
 * element in 3D space with a CSS matrix, so it follows the lid as it
 * rotates and stays sharp while the camera zooms in.
 *
 * Sizing: the element is laid out at the browser's own width (clamped to a
 * desktop range), then scaled so it exactly covers the 2.96-unit-wide
 * display. When the camera finishes zooming, the screen fills the viewport
 * at 1:1 — the hand-off to the full-page dashboard lines up.
 *
 * drei renders Html children in a separate React root, so the app's
 * contexts (auth, router) are bridged in with its-fine's useContextBridge.
 *
 * `portalRef` is a stable DOM container (the entrance stage). Without it
 * drei attaches to the canvas's event target, which is connected a moment
 * AFTER mount — drei then recreates its root and the content goes missing.
 */

// drei: in transform mode one CSS px = distanceFactor / 400 world units.
const PX_TO_WORLD_BASE = 1 / 400;

export function getScreenPixelWidth() {
  if (typeof window === 'undefined') return 1280;
  return Math.round(Math.min(1600, Math.max(960, window.innerWidth)));
}

/** Distance in CSS px from the top of `container` to `element`. */
function getOffsetWithin(element, container) {
  let offset = 0;
  let node = element;
  while (node && node !== container) {
    offset += node.offsetTop;
    node = node.offsetParent;
  }
  return offset;
}

export default function DashboardScreen({ data, angle, scrollProgressRef, portalRef }) {
  const ContextBridge = useContextBridge();
  const wrapperRef = useRef(null);
  const viewportRef = useRef(null);
  const startScrollRef = useRef(0);
  const hasScrolledRef = useRef(false);

  const pixelWidth = useMemo(getScreenPixelWidth, []);
  const pixelHeight = Math.round(pixelWidth / SCREEN_ASPECT);
  // distanceFactor that maps `pixelWidth` CSS px onto the display's width
  const distanceFactor = SCREEN.width / pixelWidth / PX_TO_WORLD_BASE;

  // Every frame: fade the dashboard in with the screen's power, and —
  // during the camera zoom — scroll back to the top so the final frame
  // matches the real dashboard page exactly.
  useFrame(() => {
    const wrapper = wrapperRef.current;
    const viewport = viewportRef.current;
    if (!wrapper || !viewport) return;

    // Once the content has loaded, start scrolled to the "Practise"
    // section, so the opening laptop greets the student with the practice
    // modes and their progress. (Done here rather than in an effect
    // because drei mounts Html children a moment after this component.)
    if (!hasScrolledRef.current && !data.isLoading) {
      const section = viewport.querySelector('[data-section="practise"]');
      if (section) {
        viewport.scrollTop = Math.max(0, getOffsetWithin(section, viewport) - 24);
        startScrollRef.current = viewport.scrollTop;
        hasScrolledRef.current = true;
      }
    }

    const power = screenPowerForAngle(angle.get());
    wrapper.style.opacity = String(power);
    wrapper.style.visibility = power > 0.01 ? 'visible' : 'hidden';

    const progress = scrollProgressRef.current;
    if (progress > 0) {
      viewport.scrollTop = startScrollRef.current * (1 - progress);
    }
  });

  return (
    <Html
      transform
      portal={portalRef}
      distanceFactor={distanceFactor}
      pointerEvents="none"
      zIndexRange={[10, 0]}
      wrapperClass={styles.htmlWrapper}
    >
      <div
        ref={wrapperRef}
        className={styles.screen}
        style={{ width: pixelWidth, height: pixelHeight, opacity: 0, visibility: 'hidden' }}
        aria-hidden="true"
      >
        <div ref={viewportRef} className={styles.viewport}>
          <div className={styles.page}>
            <ContextBridge>
              <DashboardContent data={data} isPreview />
            </ContextBridge>
          </div>
        </div>
        {/* subtle glass reflection over the display */}
        <div className={styles.glare} />
      </div>
    </Html>
  );
}
