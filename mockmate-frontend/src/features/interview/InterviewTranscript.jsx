import { useEffect, useRef } from 'react';
import { AudioLines } from 'lucide-react';
import styles from './InterviewTranscript.module.css';

/**
 * Transcript of the student's answer.
 * Live mode: live captions appear while the student speaks; on submit,
 * Whisper's more accurate transcript replaces them.
 * Offline mode: a sample answer appears word by word.
 */
function formatSeconds(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function InterviewTranscript({
  liveTranscript,
  savedTranscript,
  recordingStatus,
  isTranscribing = false,
  isLive = false,
  hasLiveCaptions = true,
  answerSeconds = 0,
}) {
  const scrollRef = useRef(null);

  // Keep the newest words in view.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [liveTranscript]);

  const isRecording = recordingStatus === 'recording';
  const textToShow = liveTranscript || (recordingStatus === 'idle' ? savedTranscript : '');
  const wordCount = textToShow ? textToShow.split(/\s+/).length : 0;

  return (
    <section className={styles.panel} aria-labelledby="transcript-heading">
      <header className={styles.header}>
        <h2 id="transcript-heading" className={styles.title}>
          <AudioLines size={16} aria-hidden="true" />
          Live transcript
        </h2>
      </header>

      <div ref={scrollRef} className={styles.body} aria-live="polite">
        {textToShow ? (
          <p className={styles.text}>
            {textToShow}
            {isRecording && <span className={styles.caret} aria-hidden="true" />}
          </p>
        ) : (
          <p className={styles.empty}>
            {recordingStatus === 'paused' && 'Recording paused.'}
            {recordingStatus === 'recording' &&
              isLive &&
              (hasLiveCaptions
                ? `Listening… ${formatSeconds(answerSeconds)}`
                : `Recording… ${formatSeconds(answerSeconds)} — your answer is transcribed when you submit it.`)}
            {recordingStatus === 'idle' &&
              (isTranscribing
                ? 'Transcribing your answer…'
                : isLive && savedTranscript === ''
                  ? 'Answer saved. We couldn’t transcribe it — check your microphone.'
                  : 'Press “Start answer” and speak — your words will appear here.')}
          </p>
        )}
      </div>

      <footer className={styles.footer}>
        <span>{wordCount} words</span>
        {recordingStatus === 'idle' && isTranscribing && <span>Improving accuracy…</span>}
        {recordingStatus === 'idle' && savedTranscript && !liveTranscript && !isTranscribing && <span>Saved answer</span>}
      </footer>
    </section>
  );
}
