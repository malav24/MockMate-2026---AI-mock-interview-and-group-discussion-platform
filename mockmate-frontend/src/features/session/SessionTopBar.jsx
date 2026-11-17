import { Clock, LogOut } from 'lucide-react';
import Button from '@/components/common/Button';
import { formatTimer } from '@/utils/formatters';
import styles from './SessionTopBar.module.css';

/**
 * Header shared by all live sessions (interview, group discussion, quiz):
 * session title, timer, a progress slot, and Finish / Exit actions.
 *
 * @param {number}  seconds      value shown on the timer
 * @param {string}  timerLabel   "Elapsed" or "Time left"
 * @param {boolean} isTimerUrgent  highlights the timer (e.g. last minute of a quiz)
 * @param {ReactNode} progress   e.g. question dots or the discussion phase
 * @param {ReactNode} primaryAction  e.g. "Finish interview" button
 */
export default function SessionTopBar({
  title,
  subtitle,
  seconds,
  timerLabel = 'Elapsed',
  isTimerUrgent = false,
  progress,
  primaryAction,
  onExit,
  exitLabel = 'Exit',
}) {
  return (
    <div className={styles.bar}>
      <div className={styles.titleBlock}>
        <p className={styles.title}>{title}</p>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>

      {progress && <div className={styles.progress}>{progress}</div>}

      <div className={styles.right}>
        <div className={`${styles.timer} ${isTimerUrgent ? styles.urgent : ''}`} role="timer" aria-label={timerLabel}>
          <Clock size={16} aria-hidden="true" />
          <span className={styles.timerLabel}>{timerLabel}</span>
          <strong>{formatTimer(seconds)}</strong>
        </div>
        {primaryAction}
        <Button variant="ghost" icon={LogOut} onClick={onExit} className={styles.exit}>
          {exitLabel}
        </Button>
      </div>
    </div>
  );
}
