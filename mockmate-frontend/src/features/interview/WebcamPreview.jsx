import { useEffect, useRef } from 'react';
import { VideoOff, UserRound } from 'lucide-react';
import styles from './WebcamPreview.module.css';

/**
 * Webcam preview panel.
 * Shows the student's live camera (local only) with a recording indicator.
 * If the camera is unavailable, a calm placeholder is shown instead —
 * the session still works.
 *
 * @param {MediaStream|null} stream
 * @param {'idle'|'recording'|'paused'} recordingStatus
 */
export default function WebcamPreview({ stream, cameraStatus, recordingStatus, onRetryCamera }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) videoRef.current.srcObject = stream;
  }, [stream]);

  return (
    <div className={styles.frame}>
      {stream ? (
        <video ref={videoRef} className={styles.video} autoPlay playsInline muted aria-label="Your camera preview" />
      ) : (
        <div className={styles.placeholder}>
          {cameraStatus === 'requesting' ? <UserRound size={36} /> : <VideoOff size={32} />}
          <span>
            {cameraStatus === 'requesting' ? 'Starting camera…' : 'Camera is off — the session continues without video.'}
          </span>
          {cameraStatus !== 'requesting' && onRetryCamera && (
            <button type="button" className={styles.retry} onClick={onRetryCamera}>
              Turn on camera
            </button>
          )}
        </div>
      )}

      {recordingStatus === 'recording' && (
        <span className={styles.rec} role="status">
          <span className={styles.recDot} aria-hidden="true" /> REC
        </span>
      )}
      {recordingStatus === 'paused' && (
        <span className={`${styles.rec} ${styles.paused}`} role="status">
          Paused
        </span>
      )}
      <span className={styles.label}>You</span>
    </div>
  );
}
