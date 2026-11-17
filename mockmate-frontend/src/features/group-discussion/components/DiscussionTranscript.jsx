import { useEffect, useRef } from 'react';
import { Loader2, Mic } from 'lucide-react';
import { AGENTS, MODERATOR, speakerLabel, speakerRole } from '../data/agentProfiles';
import { formatTimer } from '@/utils/formatters';
import styles from './DiscussionTranscript.module.css';

/**
 * Transcript sidebar. MOD, AVA, LEO, MAX and the student each have their
 * own style; every entry shows when it was said (time from the start).
 * While the student is speaking, the browser's live caption is shown as a
 * preview; Whisper's transcript replaces it when the contribution ends.
 */
function accentFor(speaker) {
  if (speaker === 'MOD') return MODERATOR.accent;
  return AGENTS[speaker]?.accent ?? 'var(--color-primary-dark)';
}

export default function DiscussionTranscript({ entries, userName, micStatus, livePreview, previewSupported }) {
  const listRef = useRef(null);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
  }, [entries.length, livePreview, micStatus]);

  return (
    <aside className={styles.sidebar} aria-label="Discussion transcript">
      <header className={styles.header}>
        <h2>Transcript</h2>
        <p>Your speech is transcribed by Whisper</p>
      </header>
      <ol className={styles.list} ref={listRef} aria-live="polite">
        {entries.length === 0 && <li className={styles.empty}>The discussion will appear here as it happens.</li>}
        {entries.map((entry) => {
          const kind = entry.speaker === 'USER' ? 'user' : entry.speaker === 'MOD' ? 'mod' : 'agent';
          return (
            <li key={entry.id} className={`${styles.entry} ${styles[kind]}`} style={{ '--accent': accentFor(entry.speaker) }}>
              <div className={styles.meta}>
                <span className={styles.name}>{speakerLabel(entry.speaker, userName)}</span>
                <span className={styles.role}>{kind === 'user' ? 'You' : speakerRole(entry.speaker)}</span>
                <time className={styles.time}>{formatTimer(Math.round(entry.offsetSeconds ?? 0))}</time>
              </div>
              <p className={styles.text}>{entry.text}</p>
            </li>
          );
        })}
        {micStatus === 'recording' && (
          <li className={`${styles.entry} ${styles.user} ${styles.pending}`}>
            <div className={styles.meta}>
              <span className={styles.name}>
                <Mic size={13} aria-hidden="true" /> {userName}
              </span>
              <span className={styles.role}>{previewSupported ? 'Live preview' : 'Recording'}</span>
            </div>
            <p className={styles.text}>{livePreview || 'Listening…'}</p>
          </li>
        )}
        {micStatus === 'transcribing' && (
          <li className={`${styles.entry} ${styles.user} ${styles.pending}`}>
            <div className={styles.meta}>
              <span className={styles.name}>{userName}</span>
              <span className={styles.role}>Whisper</span>
            </div>
            <p className={styles.text}>
              <Loader2 size={14} className={styles.spin} aria-hidden="true" /> Transcribing your point…
            </p>
          </li>
        )}
      </ol>
    </aside>
  );
}
