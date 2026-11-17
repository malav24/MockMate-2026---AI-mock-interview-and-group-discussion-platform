import styles from './EmptyState.module.css';

/**
 * Friendly placeholder when there is nothing to show yet
 * (no history, no resume, result not found, …).
 */
export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className={styles.empty}>
      {Icon && (
        <span className={styles.iconWrap} aria-hidden="true">
          <Icon size={26} />
        </span>
      )}
      <h3 className={styles.title}>{title}</h3>
      {description && <p className={styles.description}>{description}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
