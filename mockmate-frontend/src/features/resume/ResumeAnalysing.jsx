import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import styles from './ResumeAnalysing.module.css';

const ANALYSIS_STEPS = [
  'Reading your document',
  'Extracting skills and tools',
  'Identifying projects and experience',
  'Preparing your interview profile',
];
const STEP_INTERVAL_MS = 800;

/**
 * Loading animation shown while the resume is "analysed".
 * The steps advance on a timer purely for presentation — the actual wait
 * is the resumeService promise.
 */
export default function ResumeAnalysing() {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setActiveStep((step) => Math.min(step + 1, ANALYSIS_STEPS.length - 1));
    }, STEP_INTERVAL_MS);
    return () => clearInterval(intervalId);
  }, []);

  return (
    <div className={styles.wrapper} role="status" aria-live="polite">
      <div className={styles.scanner} aria-hidden="true">
        <div className={styles.page}>
          {[90, 70, 82, 55, 76, 64, 40].map((width, index) => (
            <span key={index} style={{ width: `${width}%` }} />
          ))}
        </div>
        <div className={styles.scanLine} />
      </div>
      <ol className={styles.steps}>
        {ANALYSIS_STEPS.map((step, index) => {
          const state = index < activeStep ? 'done' : index === activeStep ? 'active' : 'waiting';
          return (
            <li key={step} className={styles[state]}>
              <span className={styles.marker} aria-hidden="true">
                {state === 'done' && <Check size={13} />}
                {state === 'active' && <Loader2 size={13} className={styles.spin} />}
              </span>
              {step}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
