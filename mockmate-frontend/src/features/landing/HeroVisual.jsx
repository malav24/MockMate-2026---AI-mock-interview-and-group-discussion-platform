import { lazy, Suspense } from 'react';
import { Mic, Users, Gauge } from 'lucide-react';
import InterviewSceneFallback from '@/components/three/InterviewSceneFallback';
import ThreeErrorBoundary from '@/components/three/ThreeErrorBoundary';
import { useWebGLSupport, usePrefersReducedMotion } from '@/hooks/useEnvironment';
import styles from './HeroVisual.module.css';

// Three.js is code-split: this import only runs when the hero is rendered.
const InterviewScene = lazy(() => import('@/components/three/InterviewScene'));

/** The three small indicator chips around the 3D scene (HTML, not 3D). */
const INDICATORS = [
  { icon: Mic, title: 'Interview', detail: 'Resume-based questions', position: 'topLeft' },
  { icon: Users, title: 'Group Discussion', detail: '3 AI participants', position: 'right' },
  { icon: Gauge, title: 'Performance Feedback', detail: 'Score out of 100', position: 'bottomLeft' },
];

/**
 * Right-hand side of the hero: the 3D interview candidate scene (or its
 * static fallback)
 * with the Interview / Group Discussion / Feedback indicators.
 * Text and controls stay OUTSIDE the canvas for accessibility.
 */
export default function HeroVisual() {
  const isWebGLSupported = useWebGLSupport();
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <div className={styles.visual}>
      <div className={styles.glow} aria-hidden="true" />
      {isWebGLSupported ? (
        <ThreeErrorBoundary fallback={<InterviewSceneFallback />}>
          <Suspense fallback={<InterviewSceneFallback />}>
            <InterviewScene reducedMotion={prefersReducedMotion} />
          </Suspense>
        </ThreeErrorBoundary>
      ) : (
        <InterviewSceneFallback />
      )}

      <ul className={styles.indicators} aria-label="What you can practise">
        {INDICATORS.map(({ icon: Icon, title, detail, position }) => (
          <li key={title} className={`${styles.indicator} ${styles[position]}`}>
            <span className={styles.indicatorIcon} aria-hidden="true">
              <Icon size={16} />
            </span>
            <span>
              <strong>{title}</strong>
              <small>{detail}</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
