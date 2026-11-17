import { useEffect, useState } from 'react';

/**
 * Small browser-environment hooks used by the 3D scene and page titles.
 */

/** True when the browser can create a WebGL context. Checked once. */
export function useWebGLSupport() {
  const [isSupported] = useState(() => {
    try {
      const canvas = document.createElement('canvas');
      return Boolean(
        window.WebGLRenderingContext &&
          (canvas.getContext('webgl2') || canvas.getContext('webgl')),
      );
    } catch {
      return false;
    }
  });
  return isSupported;
}

/**
 * True when the user prefers reduced motion — either from the operating
 * system setting or from MockMate's own "Reduce animations" preference.
 */
export function usePrefersReducedMotion() {
  const getValue = () =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.dataset.reduceMotion === 'true';

  const [prefersReduced, setPrefersReduced] = useState(getValue);

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReduced(getValue());
    mediaQuery?.addEventListener('change', update);
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduce-motion'] });
    return () => {
      mediaQuery?.removeEventListener('change', update);
      observer.disconnect();
    };
  }, []);

  return prefersReduced;
}

/** Sets the browser tab title for the current page. */
export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · MockMate` : 'MockMate — AI Interview & Group Discussion Practice';
  }, [title]);
}

/** True while a CSS media query matches, e.g. useMediaQuery('(min-width: 641px)'). */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia?.(query).matches ?? false);

  useEffect(() => {
    const mediaQuery = window.matchMedia?.(query);
    if (!mediaQuery) return undefined;
    const update = () => setMatches(mediaQuery.matches);
    update();
    mediaQuery.addEventListener('change', update);
    return () => mediaQuery.removeEventListener('change', update);
  }, [query]);

  return matches;
}
