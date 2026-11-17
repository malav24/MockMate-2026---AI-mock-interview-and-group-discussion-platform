import { Clock, ArrowRight, Check } from 'lucide-react';
import Button from '@/components/common/Button';
import StatusBadge from '@/components/common/StatusBadge';
import ModeIllustration from './ModeIllustration';
import styles from './ModeCard.module.css';

/**
 * One practice mode on the selection page: illustration, description,
 * duration, what you will practise, and a start action.
 */
export default function ModeCard({ mode, badge }) {
  return (
    <article className={styles.card} aria-labelledby={`mode-${mode.id}`}>
      <div className={styles.illustrationWrap}>
        <ModeIllustration mode={mode.id} className={styles.illustration} />
        {badge && (
          <StatusBadge tone={badge.tone} className={styles.badge}>
            {badge.label}
          </StatusBadge>
        )}
      </div>

      <div className={styles.body}>
        <h2 id={`mode-${mode.id}`} className={styles.title}>
          {mode.name}
        </h2>
        <p className={styles.description}>{mode.description}</p>

        <p className={styles.duration}>
          <Clock size={15} aria-hidden="true" />
          {mode.duration}
        </p>

        <p className={styles.practiseLabel}>You will practise</p>
        <ul className={styles.practises}>
          {mode.practises.map((skill) => (
            <li key={skill}>
              <Check size={15} aria-hidden="true" />
              {skill}
            </li>
          ))}
        </ul>
      </div>

      <Button to={mode.startPath} iconRight={ArrowRight} fullWidth variant={mode.id === 'interview' ? 'primary' : 'secondary'}>
        {mode.startLabel}
      </Button>
    </article>
  );
}
