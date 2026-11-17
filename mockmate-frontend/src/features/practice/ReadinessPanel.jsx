import { useEffect, useRef } from 'react';
import { Camera, Mic, ScanFace, VideoOff } from 'lucide-react';
import Button from '@/components/common/Button';
import StatusBadge from '@/components/common/StatusBadge';
import styles from './ReadinessPanel.module.css';

const DEVICE_STATUS = {
  idle: { label: 'Not checked', tone: 'neutral' },
  requesting: { label: 'Waiting for permission…', tone: 'info' },
  granted: { label: 'Allowed', tone: 'success' },
  denied: { label: 'Blocked', tone: 'danger' },
  unavailable: { label: 'Not found', tone: 'warning' },
  unsupported: { label: 'Not supported', tone: 'warning' },
};

/**
 * Pre-session readiness: camera & microphone permission (real browser
 * permission, local preview only) and Face ID registration status.
 */
export default function ReadinessPanel({ media, faceRegistered, onRegisterFace }) {
  const videoRef = useRef(null);
  const deviceStatus = DEVICE_STATUS[media.status];

  useEffect(() => {
    if (videoRef.current && media.stream) videoRef.current.srcObject = media.stream;
  }, [media.stream]);

  return (
    <div className={styles.panel}>
      <div className={styles.preview}>
        {media.status === 'granted' ? (
          <video ref={videoRef} className={styles.video} autoPlay playsInline muted />
        ) : (
          <div className={styles.placeholder}>
            {media.status === 'denied' ? <VideoOff size={28} /> : <Camera size={28} />}
            <span>
              {media.status === 'denied'
                ? 'Camera access was blocked. Allow it from your browser’s address bar, then check again.'
                : 'Check your camera and microphone before you start.'}
            </span>
          </div>
        )}
      </div>

      <ul className={styles.checks}>
        <li>
          <Camera size={18} aria-hidden="true" />
          <span>Camera</span>
          <StatusBadge tone={deviceStatus.tone}>{deviceStatus.label}</StatusBadge>
        </li>
        <li>
          <Mic size={18} aria-hidden="true" />
          <span>Microphone</span>
          <StatusBadge tone={deviceStatus.tone}>{deviceStatus.label}</StatusBadge>
        </li>
        <li>
          <ScanFace size={18} aria-hidden="true" />
          <span>Face ID</span>
          {faceRegistered ? (
            <StatusBadge tone="success">Registered</StatusBadge>
          ) : (
            <Button size="sm" variant="soft" onClick={onRegisterFace}>
              Register now
            </Button>
          )}
        </li>
      </ul>

      {media.status !== 'granted' && (
        <Button
          variant="secondary"
          fullWidth
          icon={Camera}
          onClick={() => media.requestAccess()}
          isLoading={media.status === 'requesting'}
        >
          {media.status === 'idle' ? 'Check camera & microphone' : 'Check again'}
        </Button>
      )}
    </div>
  );
}
