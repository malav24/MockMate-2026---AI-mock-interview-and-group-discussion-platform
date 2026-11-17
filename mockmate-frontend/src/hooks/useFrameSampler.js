import { useEffect, useRef } from 'react';
import { captureFrame } from '@/utils/captureFrame';

/**
 * useFrameSampler — sends a camera frame to `onFrame` every few seconds
 * while `enabled` (used for presence analysis during interviews).
 * A new frame is only taken once the previous one has been handled, so a
 * slow network never piles up requests.
 *
 * @param {{ stream: MediaStream|null, enabled: boolean, intervalMs?: number, onFrame: (frame: Blob) => Promise<void>|void }} options
 */
export function useFrameSampler({ stream, enabled, intervalMs = 3000, onFrame }) {
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;

  useEffect(() => {
    if (!enabled || !stream) return undefined;
    let isBusy = false;
    const timerId = setInterval(async () => {
      if (isBusy || document.hidden) return;
      isBusy = true;
      try {
        const frame = await captureFrame(stream);
        if (frame) await onFrameRef.current(frame);
      } catch {
        /* a missed frame is fine — the next one follows shortly */
      } finally {
        isBusy = false;
      }
    }, intervalMs);
    return () => clearInterval(timerId);
  }, [stream, enabled, intervalMs]);
}
