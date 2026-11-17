import { useState } from 'react';
import { Lightbulb, FileText, Volume2, VolumeX } from 'lucide-react';
import StatusBadge from '@/components/common/StatusBadge';
import styles from './InterviewQuestion.module.css';

/**
 * The central question area of the live interview.
 * Shows the question number, category, the question itself and an
 * optional tip the student can reveal. The question can be read aloud.
 */
export default function InterviewQuestion({
  question,
  index,
  total,
  isAnswered,
  canReadAloud = false,
  isSpeaking = false,
  onReadAloud,
}) {
  const [isTipVisible, setIsTipVisible] = useState(false);

  return (
    <section className={styles.question} aria-labelledby="current-question" aria-live="polite">
      <div className={styles.meta}>
        <span className={styles.number}>
          Question {index + 1} <span>of {total}</span>
        </span>
        <StatusBadge tone="brand">{question.category}</StatusBadge>
        {question.basis === 'resume' && (
          <StatusBadge tone="info" icon={FileText}>
            From your resume
          </StatusBadge>
        )}
        {isAnswered && <StatusBadge tone="success">Answer submitted</StatusBadge>}
      </div>

      <h1 id="current-question" className={styles.text}>
        {question.text}
      </h1>

      <div className={styles.actions}>
        {canReadAloud && (
          <button type="button" className={styles.tipToggle} onClick={onReadAloud} aria-pressed={isSpeaking}>
            {isSpeaking ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
            {isSpeaking ? 'Stop reading' : 'Read question aloud'}
          </button>
        )}
        <button
          type="button"
          className={styles.tipToggle}
          onClick={() => setIsTipVisible((visible) => !visible)}
          aria-expanded={isTipVisible}
        >
          <Lightbulb size={15} aria-hidden="true" />
          {isTipVisible ? question.tip : 'Show answering tip'}
        </button>
      </div>
    </section>
  );
}
