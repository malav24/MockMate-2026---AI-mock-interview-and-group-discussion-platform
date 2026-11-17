import { lazy, Suspense } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { speakerLabel } from '../data/agentProfiles';
import ModeratorPanel from './ModeratorPanel';
import DiscussionControls from './DiscussionControls';
import styles from './DiscussionStage.module.css';

const DiscussionScene = lazy(() => import('../three/DiscussionScene'));

/**
 * The main visual area, shared by the full-screen and normal layouts so
 * the 3D room is never re-created when the layout changes: the 3D table
 * with AVA, LEO and MAX, MOD's topic card, the live caption of whoever is
 * speaking and the student's microphone control.
 */
export default function DiscussionStage({
  session,
  speakerId,
  currentLine,
  isThinking,
  mic,
  onToggleMic,
  micDisabled,
  immersive,
  notice,
  voiceMode,
  userName,
  onSceneReady,
  children,
}) {
  const userSpeaking = mic.status === 'recording';
  return (
    <div className={`${styles.stage} ${immersive ? styles.immersive : styles.normal}`}>
      <div className={styles.canvas}>
        <Suspense fallback={null}>
          <DiscussionScene speakerId={speakerId} compact={!immersive} onReady={onSceneReady} />
        </Suspense>
      </div>

      <div className={styles.top}>
        <ModeratorPanel
          topic={session.topic}
          difficulty={session.difficulty}
          durationSeconds={session.durationSeconds}
          speakerId={speakerId}
          isThinking={isThinking}
          userSpeaking={userSpeaking}
          compact={!immersive}
        />
      </div>

      <div className={styles.bottom}>
        <AnimatePresence mode="wait">
          {userSpeaking && mic.livePreview ? (
            <motion.p key="you" className={`${styles.caption} ${styles.userCaption}`} {...fade}>
              <span className={styles.captionText}>
                <strong>{userName}:</strong> {mic.livePreview}
              </span>
            </motion.p>
          ) : currentLine ? (
            <motion.p key={currentLine.text} className={styles.caption} {...fade}>
              <span className={styles.captionText}>
                <strong>{speakerLabel(currentLine.speaker)}:</strong> {currentLine.text}
              </span>
            </motion.p>
          ) : null}
        </AnimatePresence>
        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}
        <DiscussionControls
          status={mic.status}
          micStatus={mic.micStatus}
          level={mic.level}
          error={mic.error}
          onToggle={onToggleMic}
          disabled={micDisabled}
          variant={immersive ? 'glass' : 'light'}
        />
        {voiceMode === 'captions' && (
          <p className={styles.voiceNote}>No speech voice is available in this browser — the agents are shown as captions.</p>
        )}
      </div>
      {children}
    </div>
  );
}

const fade = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4 },
  transition: { duration: 0.25 },
};
