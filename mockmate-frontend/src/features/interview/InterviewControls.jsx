import { Mic, Pause, Play, Send, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import Button from '@/components/common/Button';
import styles from './InterviewControls.module.css';

/**
 * Recording and navigation controls for the live interview.
 *
 *  idle      → [Start answer]                (or [Re-record] if already answered)
 *  recording → [Pause]   + [Submit answer]
 *  paused    → [Resume]  + [Submit answer]
 *
 * Previous / Next are disabled while recording so an answer is never lost.
 */
export default function InterviewControls({
  recordingStatus,
  isAnswered,
  canSubmit,
  hasPrevious,
  hasNext,
  onStart,
  onPause,
  onResume,
  onSubmit,
  onPrevious,
  onNext,
}) {
  const isRecording = recordingStatus === 'recording';
  const isIdle = recordingStatus === 'idle';

  return (
    <div className={styles.controls} role="toolbar" aria-label="Interview controls">
      <div className={styles.nav}>
        <Button variant="secondary" icon={ChevronLeft} onClick={onPrevious} disabled={!hasPrevious || isRecording}>
          <span className={styles.navLabel}>Previous</span>
        </Button>
        <Button variant="secondary" iconRight={ChevronRight} onClick={onNext} disabled={!hasNext || isRecording}>
          <span className={styles.navLabel}>Next</span>
        </Button>
      </div>

      <div className={styles.record}>
        {isIdle && (
          <button type="button" className={styles.recordButton} onClick={onStart}>
            <span className={styles.recordIcon} aria-hidden="true">
              {isAnswered ? <RotateCcw size={20} /> : <Mic size={20} />}
            </span>
            {isAnswered ? 'Re-record answer' : 'Start answer'}
          </button>
        )}
        {isRecording && (
          <Button variant="secondary" icon={Pause} onClick={onPause}>
            Pause
          </Button>
        )}
        {recordingStatus === 'paused' && (
          <Button variant="soft" icon={Play} onClick={onResume}>
            Resume
          </Button>
        )}
      </div>

      <Button icon={Send} onClick={onSubmit} disabled={!canSubmit} className={styles.submit}>
        Submit answer
      </Button>
    </div>
  );
}
