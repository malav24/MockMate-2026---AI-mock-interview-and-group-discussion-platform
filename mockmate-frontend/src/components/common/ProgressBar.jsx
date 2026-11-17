import styles from './ProgressBar.module.css';

/**
 * Horizontal progress bar.
 * @param {number} value  current value
 * @param {number} max    maximum value (default 100)
 * @param {string} label  accessible label, optionally shown above the bar
 * @param {'primary'|'secondary'|'sky'|'success'|'warning'|'danger'} tone
 */
export default function ProgressBar({ value, max = 100, label, showLabel = false, tone = 'primary', size = 'md' }) {
  const percentage = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

  return (
    <div className={styles.wrapper}>
      {showLabel && label && (
        <div className={styles.labelRow}>
          <span>{label}</span>
          <span className={styles.value}>{Math.round(percentage)}%</span>
        </div>
      )}
      <div
        className={`${styles.track} ${styles[size]}`}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
      >
        <div className={`${styles.fill} ${styles[tone]}`} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}
