import { Clock } from 'lucide-react';
import { formatTimer } from '@/utils/formatters';
import styles from './DiscussionTimer.module.css';

/** Remaining time. Turns amber in the last two minutes and red in the last 30 seconds. */
export default function DiscussionTimer({ seconds, variant = 'light' }) {
  const tone = seconds <= 30 ? styles.critical : seconds <= 120 ? styles.warning : '';
  return (
    <div className={`${styles.timer} ${styles[variant]} ${tone}`} role="timer" aria-label="Time remaining">
      <Clock size={16} aria-hidden="true" />
      <strong>{formatTimer(seconds)}</strong>
    </div>
  );
}
