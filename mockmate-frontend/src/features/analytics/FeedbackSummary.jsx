import { ThumbsUp, TrendingUp, ListTodo } from 'lucide-react';
import styles from './FeedbackSummary.module.css';

const COLUMNS = [
  { key: 'strengths', title: 'Strengths', icon: ThumbsUp, tone: 'success' },
  { key: 'improvements', title: 'Areas to improve', icon: TrendingUp, tone: 'warning' },
  { key: 'suggestions', title: 'What to do next', icon: ListTodo, tone: 'brand' },
];

/** Strengths, improvement areas and actionable suggestions, side by side. */
export default function FeedbackSummary({ strengths = [], improvements = [], suggestions = [] }) {
  const content = { strengths, improvements, suggestions };

  return (
    <div className={styles.grid}>
      {COLUMNS.map(({ key, title, icon: Icon, tone }) => (
        <section key={key} className={`${styles.column} ${styles[tone]}`} aria-labelledby={`feedback-${key}`}>
          <h3 id={`feedback-${key}`} className={styles.title}>
            <Icon size={18} aria-hidden="true" />
            {title}
          </h3>
          <ul className={styles.list}>
            {content[key].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
