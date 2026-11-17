import styles from './PageHeader.module.css';

/**
 * Consistent title block at the top of student pages.
 * @param {string}    eyebrow   small label above the title
 * @param {string}    title
 * @param {string}    description
 * @param {ReactNode} actions   buttons aligned to the right
 */
export default function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <header className={styles.header}>
      <div className={styles.text}>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className={styles.title}>{title}</h1>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  );
}
