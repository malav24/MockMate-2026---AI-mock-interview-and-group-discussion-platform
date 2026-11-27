import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, RotateCcw } from 'lucide-react';
import PageHeader from '@/components/common/PageHeader';
import PageTransition from '@/components/common/PageTransition';
import Button from '@/components/common/Button';
import Loader from '@/components/common/Loader';
import EmptyState from '@/components/common/EmptyState';
import StatusBadge from '@/components/common/StatusBadge';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import { useToast } from '@/context/ToastContext';
import { getQuizReview, retryQuiz } from '@/services/quizService';
import { describeAnswer } from '@/utils/quizAnswers';
import { formatDateTime } from '@/utils/formatters';
import styles from './QuizReviewPage.module.css';

const STATUS_TONES = {
  correct: 'success',
  partial: 'warning',
  incorrect: 'danger',
  unanswered: 'neutral',
  not_evaluated: 'warning',
};
const STATUS_LABELS = {
  correct: 'Correct',
  partial: 'Partially correct',
  incorrect: 'Incorrect',
  unanswered: 'Unanswered',
  not_evaluated: 'Not evaluated',
};

function correctAnswerText(question) {
  if (question.format === 'mcq') {
    if (Array.isArray(question.correctAnswer)) return question.correctAnswer.join(' · ');
    if (question.correctAnswer) return question.correctAnswer;
    const index = Array.isArray(question.correctIndices) ? question.correctIndices[0] : question.correctIndex;
    return Number.isInteger(index) ? question.options?.[index] ?? '—' : '—';
  }
  if (Array.isArray(question.correctAnswer)) return question.correctAnswer.join(', ');
  return question.correctAnswer ?? 'See explanation';
}

function ReviewQuestion({ question, index }) {
  const status = question.status ?? 'unanswered';
  const isCoding = question.format === 'coding';
  return (
    <article className={styles.question}>
      <header className={styles.questionHeader}>
        <div>
          <span className={styles.number}>{index + 1}</span>
          <div>
            <p className={styles.meta}>
              {question.topic ?? question.category ?? 'Question'} · {question.format?.replace('_', ' ')}
              {Number.isFinite(question.points) ? ` · ${question.points} pt` : ''}
            </p>
            <h3>{question.text}</h3>
          </div>
        </div>
        <div className={styles.questionScore}>
          <StatusBadge tone={STATUS_TONES[status] ?? 'neutral'}>{STATUS_LABELS[status] ?? status}</StatusBadge>
          <strong>
            {Number(question.earnedPoints ?? 0)} / {Number(question.points ?? 0)}
          </strong>
        </div>
      </header>

      <dl className={styles.answers}>
        <div>
          <dt>Your answer</dt>
          <dd className={isCoding ? styles.code : ''}>{describeAnswer(question, question.userAnswer)}</dd>
        </div>
        {status !== 'correct' && question.correctAnswer != null && (
          <div>
            <dt>Correct answer</dt>
            <dd>{correctAnswerText(question)}</dd>
          </div>
        )}
      </dl>

      {question.explanation && <p className={styles.explanation}>{question.explanation}</p>}
      {question.overallFeedback && <p className={styles.explanation}>{question.overallFeedback}</p>}
      {question.evaluationNote && (
        <p className={styles.note}>
          <AlertTriangle size={15} aria-hidden="true" /> {question.evaluationNote}
        </p>
      )}

      {question.criteriaFeedback?.length > 0 && (
        <div className={styles.criteria}>
          <h4>Rubric feedback</h4>
          <ul>
            {question.criteriaFeedback.map((criterion, criterionIndex) => (
              <li key={`${question.id}-criterion-${criterionIndex}`}>
                <strong>{criterion.criterion ?? criterion.label ?? 'Criterion'}</strong>
                <span>{criterion.feedback ?? criterion.comment ?? ''}</span>
                {Number.isFinite(criterion.points) && (
                  <span className={styles.criterionPoints}>{criterion.points} pt</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {question.tests?.length > 0 && (
        <div className={styles.tests}>
          <h4>Test results</h4>
          <ul>
            {question.tests.map((test, testIndex) => (
              <li key={`${question.id}-test-${testIndex}`}>
                <StatusBadge tone={test.passed ? 'success' : 'danger'}>{test.passed ? 'Passed' : 'Failed'}</StatusBadge>
                <span>{test.label ?? (test.hidden ? 'Hidden test' : `Test ${testIndex + 1}`)}</span>
                {test.message && <span className={styles.testMessage}>{test.message}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {isCoding && Number.isFinite(question.passedTests) && (
        <p className={styles.note}>
          <CheckCircle2 size={15} aria-hidden="true" /> Passed {question.passedTests} of {question.totalTests ?? '?'} tests.
          Hidden test inputs and the reference solution are never shown.
        </p>
      )}
    </article>
  );
}

/** Per-question review of a submitted assessment, available only to its owner. */
export default function QuizReviewPage() {
  useDocumentTitle('Quiz review');
  const { quizId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    getQuizReview(quizId)
      .then((data) => {
        if (isCurrent) setReview(data);
      })
      .catch((failure) => {
        if (isCurrent) setError(failure?.message ?? 'Could not load this review.');
      });
    return () => {
      isCurrent = false;
    };
  }, [quizId]);

  async function handleRetry() {
    setIsRetrying(true);
    try {
      const next = await retryQuiz(quizId);
      navigate(`/session/quiz/${next.quizId}`);
    } catch (failure) {
      showToast(failure?.message ?? 'Could not start a new attempt.', 'error');
    } finally {
      setIsRetrying(false);
    }
  }

  if (error) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Review unavailable"
        description={error}
        action={<Button to="/history">Go to history</Button>}
      />
    );
  }
  if (!review) return <Loader fullPage label="Loading review…" />;

  const summary = review.evaluation?.summary ?? {};
  return (
    <PageTransition>
      <PageHeader
        eyebrow="Assessment review"
        title={review.title}
        description={`Submitted ${formatDateTime(review.date)} · ${summary.correct ?? 0} fully correct · ${summary.notEvaluated ?? 0} not evaluated`}
        actions={
          <>
            <Button variant="secondary" icon={ArrowLeft} to="/history">History</Button>
            <Button variant="secondary" icon={RotateCcw} isLoading={isRetrying} onClick={handleRetry}>
              Retry this set
            </Button>
          </>
        }
      />

      <section className={styles.overview} aria-label="Assessment summary">
        <div>
          <span>Your score</span>
          <strong>{review.score ?? 0}</strong>
          <span>/ {review.maxScore ?? 100}</span>
        </div>
        <p>
          {summary.evaluationStatus === 'complete'
            ? 'Every question was graded.'
            : summary.evaluationStatus === 'partial'
              ? 'Some questions could not be graded and were excluded from this score.'
              : 'No questions could be graded on the server — no marks were invented.'}
        </p>
        {review.evaluation?.engines && (
          <div className={styles.engines}>
            {Object.entries(review.evaluation.engines).map(([format, engine]) => (
              <StatusBadge key={format} tone="info">{format}: {engine}</StatusBadge>
            ))}
          </div>
        )}
      </section>

      <ol className={styles.list}>
        {(review.questions ?? []).map((question, index) => (
          <li key={question.id ?? index}>
            <ReviewQuestion question={question} index={index} />
          </li>
        ))}
      </ol>

      <div className={styles.footer}>
        <Link to="/history">Back to practice history</Link>
      </div>
    </PageTransition>
  );
}
