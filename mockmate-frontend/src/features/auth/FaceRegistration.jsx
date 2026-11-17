import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, ScanFace, ShieldCheck, VideoOff } from 'lucide-react';
import Button from '@/components/common/Button';
import { useMediaStream } from '@/hooks/useMediaStream';
import { registerFace } from '@/services/authService';
import { USE_MOCK_API } from '@/services/apiClient';
import { captureFrame } from '@/utils/captureFrame';
import styles from './FaceRegistration.module.css';

/** The liveness prompts shown one after another. */
const LIVENESS_STEPS = ['Centre your face in the oval', 'Blink naturally', 'Turn your head slightly'];
const STEP_DURATION_MS = 1300;

/**
 * FaceRegistration — the "Face ID" liveness check.
 *
 * Phases: 'intro' → 'camera' → 'checking' → 'done'
 * One camera frame is captured during each prompt and sent to the
 * "Auth & face liveness" service, which checks them with YOLO + OpenCV:
 * one person, a clearly visible face, and natural movement between frames.
 * Frames are analysed in memory and discarded — no image is saved anywhere.
 *
 * @param {Function} onComplete  called after a successful registration
 * @param {Function} onSkip      optional "skip for now" handler
 */
export default function FaceRegistration({ onComplete, onSkip }) {
  const [phase, setPhase] = useState('intro');
  const [stepIndex, setStepIndex] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const videoRef = useRef(null);
  const { status: cameraStatus, stream, requestAccess, stopStream } = useMediaStream();

  // Attach the live camera stream to the <video> element.
  useEffect(() => {
    if (videoRef.current && stream) videoRef.current.srcObject = stream;
  }, [stream, phase]);

  async function openCamera() {
    setPhase('camera');
    await requestAccess({ video: true, audio: false });
  }

  /** Walks through the liveness prompts, then calls the face service. */
  async function runLivenessCheck() {
    setErrorMessage('');
    setPhase('checking');
    const frames = [];
    for (let index = 0; index < LIVENESS_STEPS.length; index += 1) {
      setStepIndex(index);
      await new Promise((resolve) => setTimeout(resolve, STEP_DURATION_MS));
      const frame = await captureFrame(stream);
      if (frame) frames.push(frame);
    }
    try {
      await registerFace(frames);
      stopStream();
      setPhase('done');
    } catch (error) {
      setErrorMessage(error.message);
      setPhase('camera');
    }
  }

  const cameraUnavailable = ['denied', 'unavailable', 'unsupported'].includes(cameraStatus);

  return (
    <div className={styles.wrapper}>
      {phase === 'intro' && (
        <div className={styles.intro}>
          <span className={styles.introIcon} aria-hidden="true">
            <ScanFace size={30} />
          </span>
          <h3>Register your face</h3>
          <p className="muted">
            A short liveness check confirms it is really you at the start of each proctored session.
          </p>
          <p className={styles.privacy}>
            <ShieldCheck size={16} aria-hidden="true" />
            Frames are checked and discarded — no face images are stored (DPDP Act, 2023).
          </p>
          <div className={styles.actions}>
            <Button icon={Camera} onClick={openCamera}>
              Start face check
            </Button>
            {onSkip && (
              <Button variant="ghost" onClick={onSkip}>
                Skip for now
              </Button>
            )}
          </div>
        </div>
      )}

      {(phase === 'camera' || phase === 'checking') && (
        <div>
          <div className={styles.preview}>
            {cameraStatus === 'granted' ? (
              <video ref={videoRef} className={styles.video} autoPlay playsInline muted />
            ) : (
              <div className={styles.placeholder}>
                {cameraUnavailable ? <VideoOff size={32} /> : <Camera size={32} />}
                <span>
                  {cameraUnavailable
                    ? USE_MOCK_API
                      ? 'Camera not available — you can still complete the check.'
                      : 'Camera not available. Allow camera access in your browser, or skip for now.'
                    : 'Waiting for camera permission…'}
                </span>
              </div>
            )}
            <div className={`${styles.oval} ${phase === 'checking' ? styles.ovalActive : ''}`} aria-hidden="true" />
            {phase === 'checking' && (
              <p className={styles.prompt} role="status">
                {LIVENESS_STEPS[stepIndex]}
                <span className={styles.promptDots} aria-hidden="true">
                  {LIVENESS_STEPS.map((prompt, index) => (
                    <span key={prompt} className={index <= stepIndex ? styles.dotDone : undefined} />
                  ))}
                </span>
              </p>
            )}
          </div>
          <div className={styles.actions}>
            <Button
              icon={ScanFace}
              onClick={runLivenessCheck}
              isLoading={phase === 'checking'}
              disabled={cameraStatus === 'requesting' || (!USE_MOCK_API && cameraStatus !== 'granted')}
            >
              {phase === 'checking' ? 'Checking…' : 'Run liveness check'}
            </Button>
            {onSkip && phase !== 'checking' && (
              <Button variant="ghost" onClick={onSkip}>
                Skip for now
              </Button>
            )}
          </div>
          {errorMessage && (
            <p className={styles.error} role="alert">
              {errorMessage}
            </p>
          )}
          <p className={styles.privacyNote}>
            <ShieldCheck size={15} aria-hidden="true" />
            Your face is verified for liveness only — no images are stored.
          </p>
        </div>
      )}

      {phase === 'done' && (
        <div className={styles.intro}>
          <span className={`${styles.introIcon} ${styles.success}`} aria-hidden="true">
            <CheckCircle2 size={30} />
          </span>
          <h3>Face registered</h3>
          <p className="muted">You are ready for proctored practice sessions.</p>
          <Button onClick={onComplete}>Continue</Button>
        </div>
      )}
    </div>
  );
}
