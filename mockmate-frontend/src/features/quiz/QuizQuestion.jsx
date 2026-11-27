import { AlertTriangle, Code2, Eye } from 'lucide-react';
import StatusBadge from '@/components/common/StatusBadge';
import { QUIZ_SECTIONS } from '@/data/mockQuiz';
import { getFormatLabel } from '@/data/quizCatalog';
import styles from './QuizQuestion.module.css';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const MAX_WRITTEN = 20000;
const MAX_CODE = 50000;

function topicLabel(question) {
  return question.topic || QUIZ_SECTIONS[question.section] || 'Aptitude';
}

function QuestionMeta({ question, index, total }) {
  return (
    <div className={styles.meta}>
      <span className={styles.number}>
        Question {index + 1} <span>of {total}</span>
      </span>
      <div className={styles.badges}>
        <StatusBadge tone="brand">{topicLabel(question)}</StatusBadge>
        <StatusBadge tone="neutral">{getFormatLabel(question.format)}</StatusBadge>
        {question.difficulty && (
          <StatusBadge tone="info">
            {question.difficulty.charAt(0).toUpperCase() + question.difficulty.slice(1)}
          </StatusBadge>
        )}
        {Number.isFinite(question.points) && (
          <span className={styles.points}>{question.points} pt{question.points === 1 ? '' : 's'}</span>
        )}
      </div>
    </div>
  );
}

function McqOptions({ question, answer, onAnswerChange }) {
  const isMulti = Boolean(question.multiSelect);
  const selected = isMulti ? (Array.isArray(answer) ? answer : []) : [];
  const groupName = `quiz-${question.id}`;

  function toggle(optionIndex) {
    if (!isMulti) {
      onAnswerChange(optionIndex);
      return;
    }
    const next = selected.includes(optionIndex)
      ? selected.filter((index) => index !== optionIndex)
      : [...selected, optionIndex].sort((a, b) => a - b);
    onAnswerChange(next);
  }

  return (
    <div className={styles.options}>
      {isMulti && <p className={styles.hint}>Select every correct option.</p>}
      {question.options.map((option, optionIndex) => {
        const isSelected = isMulti ? selected.includes(optionIndex) : answer === optionIndex;
        return (
          <label key={`${question.id}-${optionIndex}`} className={`${styles.option} ${isSelected ? styles.selected : ''}`}>
            <input
              type={isMulti ? 'checkbox' : 'radio'}
              name={groupName}
              className="sr-only"
              checked={isSelected}
              onChange={() => toggle(optionIndex)}
            />
            <span className={styles.letter} aria-hidden="true">
              {OPTION_LETTERS[optionIndex]}
            </span>
            <span>{option}</span>
          </label>
        );
      })}
    </div>
  );
}

function NumericalAnswer({ question, answer, onAnswerChange }) {
  return (
    <div className={styles.field}>
      <label htmlFor={`numeric-${question.id}`} className={styles.fieldLabel}>
        Your answer
      </label>
      <input
        id={`numeric-${question.id}`}
        className={styles.textInput}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="e.g. 42, 3.5, 1/4 or 50%"
        value={typeof answer === 'string' || typeof answer === 'number' ? answer : ''}
        onChange={(event) => onAnswerChange(event.target.value)}
      />
      <p className={styles.hint}>Fractions, commas and percentages are accepted where the answer allows it.</p>
    </div>
  );
}

function WrittenAnswer({ question, answer, onAnswerChange, available }) {
  const text = typeof answer === 'string' ? answer : '';
  return (
    <div className={styles.field}>
      {available === false && (
        <p className={styles.warning} role="note">
          <AlertTriangle size={16} aria-hidden="true" />
          Written answers cannot be graded until Gemini is configured on the server. This question will be
          excluded from the score — no mark will be invented.
        </p>
      )}
      <label htmlFor={`written-${question.id}`} className={styles.fieldLabel}>
        Your answer
      </label>
      <textarea
        id={`written-${question.id}`}
        className={styles.textArea}
        rows={6}
        maxLength={MAX_WRITTEN}
        placeholder="Write a clear, complete answer. Structure it as point → reason → example."
        value={text}
        onChange={(event) => onAnswerChange(event.target.value)}
      />
      <p className={styles.counter}>
        {text.length.toLocaleString()} / {MAX_WRITTEN.toLocaleString()} characters
      </p>
    </div>
  );
}

function CodingAnswer({ question, answer, onAnswerChange, available }) {
  const code = String(answer?.code ?? '');
  const tests = question.visibleTestCases ?? [];

  return (
    <div className={styles.field}>
      <div className={styles.codeHeader}>
        <span className={styles.language}>
          <Code2 size={15} aria-hidden="true" />
          {question.language ?? 'python'}
        </span>
        <span className={styles.hint}>Complete program · reads stdin · writes stdout</span>
      </div>

      {available === false && (
        <p className={styles.warning} role="note">
          <AlertTriangle size={16} aria-hidden="true" />
          The isolated code runner is not configured on the server. You can save a solution, but this
          question cannot be scored and will be excluded from the result.
        </p>
      )}

      <label htmlFor={`code-${question.id}`} className="sr-only">
        Your program
      </label>
      <textarea
        id={`code-${question.id}`}
        className={styles.codeArea}
        rows={14}
        maxLength={MAX_CODE}
        spellCheck={false}
        autoComplete="off"
        placeholder={question.starterCode || 'Write your complete program here…'}
        value={code}
        onChange={(event) => onAnswerChange({ code: event.target.value })}
      />

      <div className={styles.codeActions}>
        {question.starterCode && !code && (
          <button
            type="button"
            className={styles.inlineButton}
            onClick={() => onAnswerChange({ code: question.starterCode })}
          >
            Insert starter code
          </button>
        )}
        <span className={styles.hint}>
          {question.testCount
            ? `${question.testCount} tests · ${question.hiddenTestCount ?? 0} hidden`
            : 'Hidden tests are added by the server'}
        </span>
      </div>

      {tests.length > 0 && (
        <div className={styles.tests}>
          <h3 className={styles.testsTitle}>
            <Eye size={15} aria-hidden="true" /> Visible tests
          </h3>
          {tests.map((test, index) => (
            <div key={`${question.id}-test-${index}`} className={styles.testCase}>
              <div>
                <span className={styles.testLabel}>Input</span>
                <pre>{test.input ? test.input : '(no input)'}</pre>
              </div>
              <div>
                <span className={styles.testLabel}>Expected output</span>
                <pre>{test.expectedOutput}</pre>
              </div>
            </div>
          ))}
          <p className={styles.hint}>
            Hidden tests run in the isolated sandbox after submission and are never shown.
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * One assessment question. Renders the control that matches the question
 * format: MCQ (single or multi-select), numerical, written or coding.
 *
 * @param {object}   question
 * @param {number}   index
 * @param {number}   total
 * @param {*}        answer          current answer in the format's shape
 * @param {Function} onAnswerChange  called with the new answer value
 * @param {object}   capabilities    { shortAnswerEvaluation, codingEvaluation }
 */
export default function QuizQuestion({
  question,
  index,
  total,
  answer,
  onAnswerChange,
  capabilities = {},
}) {
  return (
    <fieldset className={styles.question}>
      <QuestionMeta question={question} index={index} total={total} />

      <legend className={styles.text}>{question.text}</legend>

      {question.format === 'mcq' && (
        <McqOptions question={question} answer={answer} onAnswerChange={onAnswerChange} />
      )}
      {question.format === 'numerical' && (
        <NumericalAnswer question={question} answer={answer} onAnswerChange={onAnswerChange} />
      )}
      {question.format === 'short_answer' && (
        <WrittenAnswer
          question={question}
          answer={answer}
          onAnswerChange={onAnswerChange}
          available={capabilities.shortAnswerEvaluation}
        />
      )}
      {question.format === 'coding' && (
        <CodingAnswer
          question={question}
          answer={answer}
          onAnswerChange={onAnswerChange}
          available={capabilities.codingEvaluation}
        />
      )}
      {!['mcq', 'numerical', 'short_answer', 'coding'].includes(question.format) && (
        <p className={styles.warning}>
          <AlertTriangle size={16} aria-hidden="true" />
          This question format is not supported by the app. Please report it to the administrator.
        </p>
      )}
    </fieldset>
  );
}
