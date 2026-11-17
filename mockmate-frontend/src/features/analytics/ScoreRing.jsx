import styles from './ScoreRing.module.css';

/**
 * Circular score indicator, e.g. "76 / 100".
 * Drawn with two SVG circles; the coloured arc length = score / max.
 */
export default function ScoreRing({ score, max = 100, size = 168, label = 'Total score' }) {
  const strokeWidth = size * 0.07;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(1, Math.max(0, score / max));

  return (
    <div className={styles.ring} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label}: ${score} out of ${max}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="var(--color-surface-soft)"
          strokeWidth={strokeWidth}
          fill="none"
        />
        <circle
          className={styles.arc}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="var(--color-primary-dark)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className={styles.value} aria-hidden="true">
        <strong style={{ fontSize: size * 0.26 }}>{score}</strong>
        <span>/ {max}</span>
      </div>
    </div>
  );
}
