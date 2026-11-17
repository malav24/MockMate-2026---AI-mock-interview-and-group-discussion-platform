import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Maximize2, Minimize2, PhoneOff } from 'lucide-react';
import Logo from '@/components/common/Logo';
import Button from '@/components/common/Button';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import Loader from '@/components/common/Loader';
import { useAuth } from '@/context/AuthContext';
import { getFirstName } from '@/utils/formatters';
import DiscussionSetup from '../components/DiscussionSetup';
import DiscussionStage from '../components/DiscussionStage';
import DiscussionTranscript from '../components/DiscussionTranscript';
import DiscussionTimer from '../components/DiscussionTimer';
import DiscussionSummary from '../components/DiscussionSummary';
import StartDiscussionOverlay from '../components/StartDiscussionOverlay';
import { useDiscussionSession } from '../hooks/useDiscussionSession';
import styles from './GroupDiscussionPage.module.css';

/**
 * AI Group Discussion.
 *
 *   setup     topic, difficulty, duration, microphone check
 *   live      immersive full screen at first; Esc (or the exit icon) switches
 *             to the normal layout with the transcript sidebar. Changing
 *             layout never pauses or resets anything — the same 3D stage,
 *             timer, agents and audio keep running.
 *   summary   after End Discussion (or when MOD closes at the end of time)
 */
function requestFullscreen() {
  const el = document.documentElement;
  try {
    const result = el.requestFullscreen?.({ navigationUI: 'hide' });
    result?.catch?.(() => {});
  } catch {
    /* not allowed — the immersive layout still fills the window */
  }
}

function exitFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}

export default function GroupDiscussionPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const userName = getFirstName(user?.fullName ?? '') || 'You';
  const gd = useDiscussionSession();
  const [immersive, setImmersive] = useState(true);
  const [sceneReady, setSceneReady] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [entranceDone, setEntranceDone] = useState(false);

  const inSession = gd.phase === 'starting' || gd.phase === 'live' || gd.phase === 'ending';

  // Browser full screen ends (Esc or the browser's own control) → normal layout.
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setImmersive(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Esc also leaves the immersive layout when the browser was not in full screen.
  useEffect(() => {
    if (!inSession || !immersive) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape' && !confirmEnd) setImmersive(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inSession, immersive, confirmEnd]);

  // Leave full screen once the discussion is over.
  useEffect(() => {
    if (gd.phase === 'summary' || gd.phase === 'error' || gd.phase === 'setup') exitFullscreen();
  }, [gd.phase]);

  // Ask before leaving the page mid-discussion.
  useEffect(() => {
    if (gd.phase !== 'live') return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [gd.phase]);

  const handleStart = async (options) => {
    requestFullscreen(); // must run inside the click
    setImmersive(true);
    setEntranceDone(false);
    setSceneReady(false);
    const created = await gd.start(options);
    if (!created) exitFullscreen();
  };

  const handleEntranceDone = useCallback(() => {
    setEntranceDone(true);
    gd.begin();
  }, [gd]);

  const enterImmersive = () => {
    requestFullscreen();
    setImmersive(true);
  };

  const leaveImmersive = () => {
    exitFullscreen();
    setImmersive(false);
  };

  const endDiscussion = async () => {
    setConfirmEnd(false);
    await gd.finish('user');
  };

  // ------------------------------------------------------------------ setup / summary

  if (gd.phase === 'setup' || gd.phase === 'summary' || gd.phase === 'error') {
    return (
      <div className={styles.page}>
        <header className={styles.simpleBar}>
          <Logo to="/dashboard" size="sm" />
          <span className={styles.divider} />
          <span className={styles.barTitle}>AI Group Discussion</span>
          <Button variant="ghost" size="sm" icon={ArrowLeft} to="/practice" className={styles.back}>
            Practice modes
          </Button>
        </header>
        {gd.phase === 'setup' && (
          <DiscussionSetup
            micStatus={gd.mic.micStatus}
            onRequestMic={gd.mic.requestMic}
            onStart={handleStart}
            isStarting={false}
            error={gd.error}
          />
        )}
        {gd.phase === 'summary' && (
          <DiscussionSummary summary={gd.summary} topic={gd.session?.topic?.title} onRestart={() => navigate(0)} />
        )}
        {gd.phase === 'error' && (
          <div className={styles.errorBox} role="alert">
            <p>{gd.error}</p>
            <Button onClick={() => navigate(0)}>Start again</Button>
          </div>
        )}
      </div>
    );
  }

  if (!gd.session) {
    return <Loader fullPage label="Preparing the discussion room…" />;
  }

  // ------------------------------------------------------------------ live (both layouts)

  const ending = gd.phase === 'ending';
  return (
    <div className={`${styles.room} ${immersive ? styles.immersive : styles.normal}`}>
      {!immersive && (
        <header className={styles.topBar}>
          <Logo to={null} size="sm" />
          <span className={styles.divider} />
          <span className={styles.barTitle}>AI Group Discussion</span>
          <div className={styles.barRight}>
            <DiscussionTimer seconds={gd.remaining} />
            <button type="button" className={styles.iconButton} onClick={enterImmersive} aria-label="Enter full screen" title="Full screen">
              <Maximize2 size={18} />
            </button>
            <Button size="sm" variant="secondary" icon={PhoneOff} onClick={() => setConfirmEnd(true)} disabled={ending || gd.phase !== 'live'}>
              End Discussion
            </Button>
          </div>
        </header>
      )}

      <div className={styles.body}>
        <DiscussionStage
          session={gd.session}
          speakerId={gd.speakerId}
          currentLine={gd.currentLine}
          isThinking={gd.isThinking}
          mic={gd.mic}
          onToggleMic={gd.toggleMic}
          micDisabled={gd.phase !== 'live'}
          immersive={immersive}
          notice={gd.notice}
          voiceMode={gd.voiceMode}
          userName={userName}
          onSceneReady={() => setSceneReady(true)}
        >
          {immersive && (
            <>
              <div className={styles.cornerLeft}>
                <Logo to={null} size="sm" />
              </div>
              <div className={styles.cornerRight}>
                <DiscussionTimer seconds={gd.remaining} variant="glass" />
                <Button size="sm" variant="secondary" icon={PhoneOff} onClick={() => setConfirmEnd(true)} disabled={ending || gd.phase !== 'live'}>
                  End
                </Button>
                <button
                  type="button"
                  className={`${styles.iconButton} ${styles.glassButton}`}
                  onClick={leaveImmersive}
                  aria-label="Exit full screen (Esc)"
                  title="Exit full screen (Esc)"
                >
                  <Minimize2 size={18} />
                </button>
              </div>
            </>
          )}
          <StartDiscussionOverlay
            visible={!entranceDone}
            topic={gd.session.topic.title}
            ready={sceneReady}
            onDone={handleEntranceDone}
          />
          {ending && (
            <div className={styles.endingVeil} role="status">
              <Loader label="Saving the discussion and preparing your summary…" />
            </div>
          )}
        </DiscussionStage>

        {!immersive && (
          <DiscussionTranscript
            entries={gd.transcript}
            userName={userName}
            micStatus={gd.mic.status}
            livePreview={gd.mic.livePreview}
            previewSupported={gd.mic.previewSupported}
          />
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmEnd}
        title="End the discussion?"
        confirmLabel="End Discussion"
        tone="danger"
        onConfirm={endDiscussion}
        onCancel={() => setConfirmEnd(false)}
      >
        The agents will stop, anything you just said will be transcribed and saved, and your summary will be prepared.
      </ConfirmDialog>
    </div>
  );
}
