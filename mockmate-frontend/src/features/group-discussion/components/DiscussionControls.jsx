import { Loader2, Mic, MicOff, Square } from 'lucide-react';
import styles from './DiscussionControls.module.css';

/**
 * The student's microphone control.
 *   off           → "Turn mic on" (the agent who is speaking yields the floor)
 *   recording     → "Done speaking", with a live input-level ring
 *   transcribing  → Whisper is processing the contribution
 */
export default function DiscussionControls({ status, micStatus, level = 0, error, onToggle, disabled, variant = 'light' }) {
  const recording = status === 'recording';
  const transcribing = status === 'transcribing';
  const blocked = micStatus === 'denied' || micStatus === 'unavailable';

  let label = 'Turn mic on';
  let Icon = Mic;
  if (recording) {
    label = 'Done speaking';
    Icon = Square;
  } else if (transcribing) {
    label = 'Transcribing…';
    Icon = Loader2;
  } else if (blocked) {
    label = 'Microphone blocked';
    Icon = MicOff;
  }

  return (
    <div className={`${styles.controls} ${styles[variant]}`}>
      <button
        type="button"
        className={`${styles.mic} ${recording ? styles.recording : ''}`}
        onClick={onToggle}
        disabled={disabled || transcribing}
        aria-pressed={recording}
        style={{ '--level': recording ? Math.min(1, level * 1.4) : 0 }}
      >
        <span className={styles.icon}>
          <Icon size={18} aria-hidden="true" className={transcribing ? styles.spin : ''} />
        </span>
        {label}
      </button>
      {recording && <span className={styles.hint}>Recording — pause for a few seconds or press Done</span>}
      {!recording && error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
