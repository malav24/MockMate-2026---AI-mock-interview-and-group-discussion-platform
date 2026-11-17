import StatusBadge from '@/components/common/StatusBadge';
import { QUIZ_SECTIONS } from '@/data/mockQuiz';
import styles from './QuizQuestion.module.css';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

/**
 * One multiple-choice question.
 * Options are native radio inputs (keyboard accessible: arrow keys to move,
 * space to select) styled as large clickable rows.
 */
export default function QuizQuestion({ question, index, total, selectedIndex, onSelect }) {
  const groupName = `quiz-${question.id}`;

  return (
    <fieldset className={styles.question}>
      <div className={styles.meta}>
        <span className={styles.number}>
          Question {index + 1} <span>of {total}</span>
        </span>
        <StatusBadge tone="brand">{QUIZ_SECTIONS[question.section]}</StatusBadge>
      </div>

      <legend className={styles.text}>{question.text}</legend>

      <div className={styles.options}>
        {question.options.map((option, optionIndex) => {
          const isSelected = selectedIndex === optionIndex;
          return (
            <label key={option} className={`${styles.option} ${isSelected ? styles.selected : ''}`}>
              <input
                type="radio"
                name={groupName}
                className="sr-only"
                checked={isSelected}
                onChange={() => onSelect(optionIndex)}
              />
              <span className={styles.letter} aria-hidden="true">
                {OPTION_LETTERS[optionIndex]}
              </span>
              <span>{option}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
