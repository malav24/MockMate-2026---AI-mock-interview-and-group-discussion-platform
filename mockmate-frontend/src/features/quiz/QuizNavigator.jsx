import Button from '@/components/common/Button';
import ProgressBar from '@/components/common/ProgressBar';
import { Send } from 'lucide-react';
import { isAnswerProvided } from '@/utils/quizAnswers';
import styles from './QuizNavigator.module.css';

/**
 * Side panel: answered-count progress, a numbered grid to jump to any
 * question, and the Submit button.
 */
export default function QuizNavigator({ questions, answers, currentIndex, onSelect, onSubmit }) {
  const answeredCount = questions.filter((question) => isAnswerProvided(question, answers[question.id])).length;

  return (
    <aside className={styles.panel} aria-label="Question navigator">
      <div className={styles.progressRow}>
        <span>Answered</span>
        <strong>
          {answeredCount}/{questions.length}
        </strong>
      </div>
      <ProgressBar value={answeredCount} max={questions.length} label="Questions answered" tone="secondary" />

      <ol className={styles.grid}>
        {questions.map((question, index) => {
          const isAnswered = isAnswerProvided(question, answers[question.id]);
          const isCurrent = index === currentIndex;
          return (
            <li key={question.id}>
              <button
                type="button"
                className={`${styles.cell} ${isAnswered ? styles.answered : ''} ${isCurrent ? styles.current : ''}`}
                onClick={() => onSelect(index)}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Question ${index + 1} (${question.format ?? 'mcq'})${isAnswered ? ', answered' : ', not answered'}`}
              >
                {index + 1}
              </button>
            </li>
          );
        })}
      </ol>

      <ul className={styles.legend} aria-hidden="true">
        <li><span className={`${styles.swatch} ${styles.answered}`} /> Answered</li>
        <li><span className={styles.swatch} /> Not answered</li>
      </ul>

      <Button icon={Send} fullWidth onClick={onSubmit}>
        Submit assessment
      </Button>
    </aside>
  );
}
