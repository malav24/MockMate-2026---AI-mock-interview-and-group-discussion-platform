import styles from './StatusBadge.module.css';

/**
 * Small status pill, e.g. "Registered", "Recording", "Completed".
 * @param {'neutral'|'info'|'success'|'warning'|'danger'|'brand'} tone
 * @param {boolean} pulse    shows an animated "live" dot
 * @param {Component} icon   optional Lucide icon
 */
export default function StatusBadge({ children, tone = 'neutral', pulse = false, icon: Icon, className = '' }) {
  return (
    <span className={`${styles.badge} ${styles[tone]} ${className}`}>
      {pulse && <span className={styles.dot} aria-hidden="true" />}
      {Icon && <Icon size={14} aria-hidden="true" />}
      {children}
    </span>
  );
}
