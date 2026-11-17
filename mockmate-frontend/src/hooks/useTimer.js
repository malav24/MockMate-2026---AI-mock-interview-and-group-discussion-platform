import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A pausable timer that counts up (session duration) or down (quiz time limit).
 *
 * @param {object}   options
 * @param {'up'|'down'} options.direction  count up from 0, or down from initialSeconds
 * @param {number}   options.initialSeconds starting value for a countdown
 * @param {boolean}  options.autoStart     start ticking immediately
 * @param {Function} options.onExpire      called once when a countdown reaches 0
 */
export function useTimer({ direction = 'up', initialSeconds = 0, autoStart = false, onExpire } = {}) {
  const [seconds, setSeconds] = useState(direction === 'down' ? initialSeconds : 0);
  const [isRunning, setIsRunning] = useState(autoStart);
  const onExpireRef = useRef(onExpire);

  // Keep the latest callback without restarting the interval.
  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  // Tick once per second while running.
  useEffect(() => {
    if (!isRunning) return undefined;
    const intervalId = setInterval(() => {
      setSeconds((current) => (direction === 'down' ? Math.max(0, current - 1) : current + 1));
    }, 1000);
    return () => clearInterval(intervalId);
  }, [isRunning, direction]);

  // Stop and notify when a countdown hits zero.
  useEffect(() => {
    if (direction === 'down' && isRunning && seconds === 0) {
      setIsRunning(false);
      onExpireRef.current?.();
    }
  }, [direction, isRunning, seconds]);

  const start = useCallback(() => setIsRunning(true), []);
  const pause = useCallback(() => setIsRunning(false), []);
  const reset = useCallback(() => {
    setIsRunning(false);
    setSeconds(direction === 'down' ? initialSeconds : 0);
  }, [direction, initialSeconds]);

  return { seconds, isRunning, start, pause, resume: start, reset };
}
