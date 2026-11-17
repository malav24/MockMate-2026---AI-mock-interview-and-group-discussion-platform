import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3, Quaternion, MathUtils } from 'three';
import { SCREEN } from './laptopDimensions';

/**
 * DashboardTransition — the camera.
 *
 *   idle / opening : a three-quarter product shot, framed for the current
 *                    aspect ratio, with a little pointer parallax
 *   zooming        : flies straight at the display along its normal until
 *                    the dashboard on it covers the viewport at 1:1, while
 *                    the screen content scrolls back to the top
 *   → onZoomed()   : DashboardEntrance cross-fades to the real page
 *
 * With reduced motion there is no flight: onZoomed fires immediately and
 * the overlay simply fades.
 */

const ZOOM_DURATION = 1.5; // seconds
const HOME_TARGET = new Vector3(0, 0.75, 0.05);

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Camera position for the three-quarter "product shot", per aspect ratio. */
function getHomePosition(aspect) {
  // Pull back on narrow (portrait) screens so the whole laptop fits.
  const distanceScale = aspect < 1 ? 1.15 / aspect : aspect < 1.3 ? 1.15 : 1;
  return new Vector3(3.3, 2.55, 6.1).multiplyScalar(distanceScale);
}

/**
 * Where the camera must be so the display exactly covers the viewport:
 * in landscape the display's width fills the viewport width (its top edge
 * aligned to the top of the viewport, like a scrolled-to-top page); in
 * portrait the whole display is shown.
 */
function getScreenShot(anchor, camera, aspect) {
  const center = anchor.getWorldPosition(new Vector3());
  const normal = anchor.getWorldDirection(new Vector3()); // display faces local +z
  const up = new Vector3(0, 1, 0).applyQuaternion(anchor.getWorldQuaternion(new Quaternion()));
  const tanHalfFov = Math.tan(MathUtils.degToRad(camera.fov) / 2);

  const fitWidth = SCREEN.width / 2 / (tanHalfFov * aspect);
  const fitHeight = SCREEN.height / 2 / tanHalfFov;
  const isLandscape = aspect >= 1;
  const distance = isLandscape ? fitWidth : Math.max(fitWidth, fitHeight);

  // Shift so the display's top edge meets the viewport's top edge.
  const visibleHeight = 2 * distance * tanHalfFov;
  const shiftUp = isLandscape ? Math.max(0, (SCREEN.height - visibleHeight) / 2) : 0;
  const lookAt = center.clone().addScaledVector(up, shiftUp);

  return { position: lookAt.clone().addScaledVector(normal, distance), lookAt };
}

export default function DashboardTransition({ phase, anchorRef, reducedMotion, scrollProgressRef, onZoomed }) {
  const { camera, size } = useThree();
  const aspect = size.width / size.height;
  const lookAtRef = useRef(HOME_TARGET.clone());
  const zoomRef = useRef(null); // { fromPosition, fromLookAt, elapsed, done }

  // Place the camera immediately on mount / resize (no visible jump).
  useEffect(() => {
    if (phase === 'idle' || phase === 'opening') {
      camera.position.copy(getHomePosition(aspect));
      lookAtRef.current.copy(HOME_TARGET);
      camera.lookAt(lookAtRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-frame only on aspect change
  }, [aspect, camera]);

  useEffect(() => {
    if (phase !== 'zooming') return;
    if (reducedMotion) {
      scrollProgressRef.current = 1;
      onZoomed();
      return;
    }
    zoomRef.current = {
      fromPosition: camera.position.clone(),
      fromLookAt: lookAtRef.current.clone(),
      elapsed: 0,
      done: false,
    };
  }, [phase, reducedMotion, camera, onZoomed, scrollProgressRef]);

  useFrame((state, delta) => {
    if (phase === 'idle' || phase === 'opening') {
      // Gentle parallax with the pointer, around the product-shot position.
      const home = getHomePosition(aspect);
      const parallax = reducedMotion ? 0 : 0.35;
      home.x += state.pointer.x * parallax;
      home.y += state.pointer.y * parallax * 0.5;
      camera.position.x = MathUtils.damp(camera.position.x, home.x, 2.5, delta);
      camera.position.y = MathUtils.damp(camera.position.y, home.y, 2.5, delta);
      camera.position.z = MathUtils.damp(camera.position.z, home.z, 2.5, delta);
      camera.lookAt(lookAtRef.current);
      return;
    }

    const zoom = zoomRef.current;
    if (phase !== 'zooming' || !zoom || zoom.done || !anchorRef.current) return;

    // Clamp each step so the flight stays smooth on slow devices
    zoom.elapsed = Math.min(ZOOM_DURATION, zoom.elapsed + Math.min(delta, 1 / 30));
    const t = easeInOutCubic(zoom.elapsed / ZOOM_DURATION);
    // The target is recomputed every frame from the live display position,
    // so it stays exact even if the laptop is still settling.
    const shot = getScreenShot(anchorRef.current, camera, aspect);
    camera.position.lerpVectors(zoom.fromPosition, shot.position, t);
    lookAtRef.current.lerpVectors(zoom.fromLookAt, shot.lookAt, t);
    camera.lookAt(lookAtRef.current);
    scrollProgressRef.current = t;

    if (zoom.elapsed >= ZOOM_DURATION) {
      zoom.done = true;
      onZoomed();
    }
  });

  return null;
}
