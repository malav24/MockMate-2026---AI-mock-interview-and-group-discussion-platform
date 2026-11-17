import { Html } from '@react-three/drei';
import { AGENTS } from '../data/agentProfiles';
import styles from './ParticipantStatus.module.css';

/**
 * Name, role and speaking / listening state for one seated participant,
 * pinned in 3D to the table edge in front of them.
 */
export default function ParticipantStatus({ agentId, position, isSpeaking, visible = true, compact = false }) {
  const agent = AGENTS[agentId];
  return (
    <Html position={position} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div
        className={`${styles.chip} ${isSpeaking ? styles.speaking : ''} ${visible ? styles.visible : ''} ${compact ? styles.compact : ''}`}
        style={{ '--accent': agent.accent }}
      >
        <span className={styles.name}>{agent.name}</span>
        {!compact && <span className={styles.role}>{agent.shortRole}</span>}
        <span className={styles.state} aria-hidden="true">
          {isSpeaking ? (
            <span className={styles.bars}>
              <i />
              <i />
              <i />
            </span>
          ) : (
            <span className={styles.dot} />
          )}
        </span>
        <span className="sr-only">{isSpeaking ? 'speaking' : 'listening'}</span>
      </div>
    </Html>
  );
}
