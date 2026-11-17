import styles from './QuestionProgress.module.css';

/**
 * Row of numbered steps showing which questions are answered.
 * Clicking a number jumps to that question (disabled while recording).
 */
export default function QuestionProgress({ questions, currentIndex, answers, onSelect, disabled }) {
  return (
    <ol className={styles.progress} aria-label="Question progress">
      {questions.map((question, index) => {
        const isCurrent = index === currentIndex;
        const isAnswered = Boolean(answers[question.id]);
        return (
          <li key={question.id}>
            <button
              type="button"
              className={`${styles.step} ${isAnswered ? styles.answered : ''} ${isCurrent ? styles.current : ''}`}
              onClick={() => onSelect(index)}
              disabled={disabled}
              aria-current={isCurrent ? 'step' : undefined}
              aria-label={`Question ${index + 1}${isAnswered ? ', answered' : ''}`}
            >
              {index + 1}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
