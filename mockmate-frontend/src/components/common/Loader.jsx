import styles from './Loader.module.css';

/**
 * Loading indicator.
 * @param {string}  label     text shown under the spinner (also read by screen readers)
 * @param {boolean} fullPage  centres the loader in the viewport area
 */
export default function Loader({ label = 'Loading…', fullPage = false }) {
  return (
    <div className={fullPage ? styles.fullPage : styles.inline} role="status" aria-live="polite">
      <span className={styles.spinner} aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </div>
  );
}

/** Grey placeholder block shown while content is loading. */
export function Skeleton({ height = 16, width = '100%', radius = 8 }) {
  return <span className={styles.skeleton} style={{ height, width, borderRadius: radius }} aria-hidden="true" />;
}
