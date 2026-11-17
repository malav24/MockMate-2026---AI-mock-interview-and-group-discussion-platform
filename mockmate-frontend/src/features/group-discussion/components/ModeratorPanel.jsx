import { motion } from 'framer-motion';
import { MODERATOR, speakerLabel } from '../data/agentProfiles';
import styles from './ModeratorPanel.module.css';

const DIFFICULTY = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

/**
 * The topic card with MOD's status. MOD has no seat at the table, so this
 * card is where the moderator "appears": it lights up while MOD speaks and
 * shows who has the floor.
 */
export default function ModeratorPanel({ topic, difficulty, durationSeconds, speakerId, isThinking, userSpeaking, compact = false }) {
  const modSpeaking = speakerId === 'MOD';
  let status;
  if (userSpeaking) status = 'You have the floor';
  else if (modSpeaking) status = 'MOD is speaking';
  else if (speakerId) status = `${speakerLabel(speakerId)} has the floor`;
  else if (isThinking) status = 'Next speaker is preparing…';
  else status = 'Floor is open';

  return (
    <motion.div
      className={`${styles.card} ${compact ? styles.compact : ''} ${modSpeaking ? styles.modActive : ''}`}
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.4 }}
    >
      <p className={styles.eyebrow}>
        Group discussion
        {!compact && (
          <span className={styles.meta}>
            {' '}
            · {DIFFICULTY[difficulty] ?? difficulty} · {Math.round(durationSeconds / 60)} min
          </span>
        )}
      </p>
      <h2 className={styles.topic}>“{topic.title}”</h2>
      <p className={styles.status} aria-live="polite">
        <span className={styles.mod} style={{ '--accent': MODERATOR.accent }}>
          MOD
        </span>
        {status}
        {(modSpeaking || userSpeaking) && (
          <span className={styles.bars} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
      </p>
    </motion.div>
  );
}
