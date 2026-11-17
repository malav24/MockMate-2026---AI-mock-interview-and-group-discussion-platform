import { Gauge, MessageCircleWarning, Timer, ScanFace, Mic, ShieldAlert } from 'lucide-react';
import StatusBadge from '@/components/common/StatusBadge';
import { formatTimer } from '@/utils/formatters';
import styles from './InterviewMetrics.module.css';

const IDEAL_PACE = { min: 120, max: 160 }; // words per minute

/** Turns a words-per-minute value into a friendly label + tone. */
function describePace(paceWpm) {
  if (!paceWpm) return { label: 'Waiting', tone: 'neutral' };
  if (paceWpm < IDEAL_PACE.min) return { label: 'A little slow', tone: 'warning' };
  if (paceWpm > IDEAL_PACE.max) return { label: 'A little fast', tone: 'warning' };
  return { label: 'Comfortable', tone: 'success' };
}

const MIC_STATUS = {
  recording: { label: 'Listening', tone: 'danger', pulse: true },
  paused: { label: 'Paused', tone: 'warning' },
  idle: { label: 'Ready', tone: 'neutral' },
};

/**
 * Compact live performance sidebar:
 * speaking pace, filler words, speaking time, presence, mic and integrity.
 * `presence` holds the latest YOLO + OpenCV signals from the server (live mode).
 */
function describePresence(cameraStatus, presence) {
  if (cameraStatus !== 'granted') return { label: 'Camera off', tone: 'neutral' };
  if (!presence) return { label: 'Face in frame', tone: 'success', pulse: true };
  if (presence.peopleCount > 1) return { label: 'Another person in view', tone: 'warning' };
  if (presence.phoneDetected) return { label: 'Phone detected', tone: 'warning' };
  if (!presence.facePresent) return { label: 'Face not visible', tone: 'warning' };
  if (!presence.lookingAtCamera) return { label: 'Look at the camera', tone: 'warning' };
  return { label: 'Good eye contact', tone: 'success', pulse: true };
}

export default function InterviewMetrics({
  metrics,
  recordingStatus,
  cameraStatus,
  presence = null,
  tabSwitchCount,
  isHidden = false,
}) {
  if (isHidden) {
    return (
      <aside className={styles.sidebar} aria-label="Live performance">
        <h2 className={styles.title}>Live performance</h2>
        <p className={styles.hiddenNote}>
          Live metrics are hidden so you can focus. You can turn them back on in Profile → Preferences.
          They are still included in your scorecard.
        </p>
      </aside>
    );
  }

  const pace = describePace(metrics.paceWpm);
  const mic = MIC_STATUS[recordingStatus];
  const presenceStatus = describePresence(cameraStatus, presence);

  return (
    <aside className={styles.sidebar} aria-label="Live performance">
      <h2 className={styles.title}>Live performance</h2>

      <dl className={styles.metrics}>
        <div className={styles.metric}>
          <dt>
            <Gauge size={16} aria-hidden="true" /> Speaking pace
          </dt>
          <dd>
            <strong>{metrics.paceWpm || '—'}</strong>
            <span className={styles.unit}>wpm</span>
            <StatusBadge tone={pace.tone}>{pace.label}</StatusBadge>
          </dd>
          <div className={styles.paceScale} aria-hidden="true">
            <span className={styles.idealBand} />
            {metrics.paceWpm > 0 && (
              <span
                className={styles.paceMarker}
                style={{ left: `${Math.min(100, Math.max(0, ((metrics.paceWpm - 60) / 160) * 100))}%` }}
              />
            )}
          </div>
        </div>

        <div className={styles.metric}>
          <dt>
            <MessageCircleWarning size={16} aria-hidden="true" /> Filler words
          </dt>
          <dd>
            <strong>{metrics.fillerWordCount}</strong>
            <span className={styles.unit}>um · uh · like</span>
          </dd>
        </div>

        <div className={styles.metric}>
          <dt>
            <Timer size={16} aria-hidden="true" /> Speaking time
          </dt>
          <dd>
            <strong>{formatTimer(metrics.speakingSeconds)}</strong>
          </dd>
        </div>

        <div className={styles.metric}>
          <dt>
            <ScanFace size={16} aria-hidden="true" /> Presence
          </dt>
          <dd>
            <StatusBadge tone={presenceStatus.tone} pulse={presenceStatus.pulse}>
              {presenceStatus.label}
            </StatusBadge>
          </dd>
        </div>

        <div className={styles.metric}>
          <dt>
            <Mic size={16} aria-hidden="true" /> Microphone
          </dt>
          <dd>
            <StatusBadge tone={mic.tone} pulse={mic.pulse}>
              {mic.label}
            </StatusBadge>
            {recordingStatus === 'recording' && (
              <span className={styles.equaliser} aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </span>
            )}
          </dd>
        </div>

        <div className={styles.metric}>
          <dt>
            <ShieldAlert size={16} aria-hidden="true" /> Integrity
          </dt>
          <dd>
            {tabSwitchCount === 0 ? (
              <StatusBadge tone="success">No alerts</StatusBadge>
            ) : (
              <StatusBadge tone="warning">
                {tabSwitchCount} tab switch{tabSwitchCount > 1 ? 'es' : ''}
              </StatusBadge>
            )}
          </dd>
        </div>
      </dl>
    </aside>
  );
}
