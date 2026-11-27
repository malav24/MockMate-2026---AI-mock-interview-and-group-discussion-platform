import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Clock,
  Ban,
  AlertTriangle,
  TimerOff,
  History,
} from 'lucide-react';
import Button from '@/components/common/Button';
import Loader from '@/components/common/Loader';
import EmptyState from '@/components/common/EmptyState';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import SessionTopBar from '@/features/session/SessionTopBar';
import QuizQuestion from '@/features/quiz/QuizQuestion';
import QuizNavigator from '@/features/quiz/QuizNavigator';
import ModeIllustration from '@/features/practice/ModeIllustration';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useTimer } from '@/hooks/useTimer';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import {
  getQuiz,
  getQuizAttempt,
  submitQuiz,
  getQuizDraft,
  saveQuizDraft,
  clearQuizDraft,
} from '@/services/quizService';
import { getCategoryLabel, getFormatLabel } from '@/data/quizCatalog';
import { isAnswerProvided } from '@/utils/quizAnswers';
import { formatDuration } from '@/utils/formatters';
import styles from './QuizPage.module.css';

function quizTitle(attempt) {
  const categories = attempt.categories ?? [attempt.category ?? 'aptitude'];
  return `AI Quiz — ${categories.map(getCategoryLabel).join(' & ')}`;
}

function quizSubtitle(attempt) {
  const categories = attempt.categories ?? [attempt.category ?? 'aptitude'];
  const formats = [...new Set((attempt.questions ?? []).map((question) => question.format))];
  return `${categories.map(getCategoryLabel).join(' · ')} · ${formats.map(getFormatLabel).join(' · ')}`;
}

/**
 * Quiz & Aptitude workspace.
 *
 * Two entry points share this runner:
 *   /session/quiz            the original curated aptitude round (intro screen)
 *   /session/quiz/:quizId    an AI-generated assessment (starts immediately)
 *
 * Answers are saved as a local draft on every change, so a refresh or a
 * closed tab resumes the same attempt with the server's remaining time.
 */
export default function QuizPage() {
  useDocumentTitle('Quiz & Aptitude');
  const { quizId } = useParams();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(null);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    let isCurrent = true;
    const load = quizId ? getQuizAttempt(quizId) : getQuiz();
    load
      .then((data) => {
        if (!isCurrent) return;
        if (data.status && data.status !== 'in_progress') {
          if (data.resultId) navigate(`/results/${data.resultId}`, { replace: true });
          else navigate('/history', { replace: true });
          return;
        }
        setAttempt(data);
      })
      .catch((error) => {
        if (isCurrent) setLoadError(error?.message ?? 'Could not load this assessment.');
      });
    return () => {
      isCurrent = false;
    };
  }, [quizId, navigate]);

  if (loadError) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Assessment unavailable"
        description={loadError}
        action={<Button to="/practice/quiz-setup">Start a new assessment</Button>}
      />
    );
  }

  if (!attempt) return <Loader fullPage label="Loading assessment…" />;

  return <QuizRunner key={attempt.quizId} attempt={attempt} />;
}

function QuizRunner({ attempt }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const isDynamic = !attempt.legacy;
  const questions = attempt.questions ?? [];
  const draft = useMemo(() => getQuizDraft(attempt.quizId), [attempt.quizId]);

  const [hasStarted, setHasStarted] = useState(isDynamic);
  const [answers, setAnswers] = useState({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dialog, setDialog] = useState(null); // 'submit' | 'exit'
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [resumed, setResumed] = useState(false);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const timerSecondsRef = useRef(0);

  // Restore the local draft before any persistence effect can overwrite it.
  useEffect(() => {
    if (draft?.answers && typeof draft.answers === 'object') {
      setAnswers(draft.answers);
      setResumed(Object.keys(draft.answers).length > 0);
    }
    if (Number.isInteger(draft?.currentIndex) && draft.currentIndex < questions.length) {
      setCurrentIndex(draft.currentIndex);
    }
    setHydrated(true);
  }, [draft, questions.length]);

  const handleSubmit = useCallback(
    async (isAutoSubmit = false) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      setDialog(null);
      if (isAutoSubmit) showToast('Time is up — your answers were submitted.', 'info');
      try {
        const elapsed = Math.max(0, Number(attempt.durationSeconds ?? 0) - timerSecondsRef.current);
        const result = await submitQuiz({
          quizId: attempt.quizId,
          answers: answersRef.current,
          durationSeconds: elapsed,
          domainId: user.assignedDomainId,
        });
        clearQuizDraft(attempt.quizId);
        navigate(`/results/${result.id}`, { replace: true });
      } catch (error) {
        setIsSubmitting(false);
        showToast(error?.message ?? 'Could not submit the assessment. Please try again.', 'error');
      }
    },
    [attempt, isSubmitting, navigate, showToast, user.assignedDomainId],
  );

  const initialSeconds = Number.isFinite(attempt.remainingSeconds)
    ? attempt.remainingSeconds
    : attempt.durationSeconds ?? 900;

  const timer = useTimer({
    direction: 'down',
    initialSeconds,
    onExpire: () => handleSubmit(true),
  });
  timerSecondsRef.current = timer.seconds;

  // Dynamic quizzes start as soon as they are generated; the server clock is
  // already running. The legacy round waits for the intro screen.
  useEffect(() => {
    if (isDynamic && timer.seconds > 0) timer.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resume-safe draft (answers + current question). The remaining time comes
  // from the server, so it is deliberately not stored locally.
  useEffect(() => {
    if (!hydrated || !hasStarted || isSubmitting) return;
    saveQuizDraft(attempt.quizId, { answers, currentIndex });
  }, [answers, currentIndex, attempt.quizId, hasStarted, hydrated, isSubmitting]);

  function handleStart() {
    setHasStarted(true);
    if (timer.seconds > 0) timer.start();
    else showToast('The time limit for this attempt has ended. Submit your saved answers.', 'info');
  }

  const setAnswer = useCallback((questionId, value) => {
    setAnswers((current) => ({ ...current, [questionId]: value }));
  }, []);

  if (isSubmitting) return <Loader fullPage label="Scoring your answers…" />;

  if (!hasStarted) {
    return (
      <div className={styles.intro}>
        <ModeIllustration mode="quiz" className={styles.introIllustration} />
        <p className="eyebrow">Quiz &amp; Aptitude</p>
        <h1 className={styles.introTitle}>Mixed aptitude assessment</h1>
        <ul className={styles.introFacts}>
          <li>
            <ListChecks size={18} aria-hidden="true" /> {questions.length} multiple-choice questions
          </li>
          <li>
            <Clock size={18} aria-hidden="true" /> {formatDuration(attempt.durationSeconds)} time limit —
            auto-submits at zero
          </li>
          <li>
            <Ban size={18} aria-hidden="true" /> No negative marking · 10 points per correct answer
          </li>
        </ul>
        <div className={styles.introActions}>
          <Button variant="secondary" to="/practice">
            Back
          </Button>
          <Button size="lg" onClick={handleStart}>
            Start assessment
          </Button>
        </div>
      </div>
    );
  }

  const question = questions[currentIndex];
  const unansweredCount = questions.filter(
    (item) => !isAnswerProvided(item, answers[item.id]),
  ).length;
  const isExpired = timer.seconds <= 0;
  const warnings = attempt.generation?.warnings ?? [];

  return (
    <div>
      <SessionTopBar
        title={attempt.legacy ? 'Quiz & Aptitude' : quizTitle(attempt)}
        subtitle={attempt.legacy ? 'Quantitative · Logical · Verbal' : quizSubtitle(attempt)}
        seconds={timer.seconds}
        timerLabel="Time left"
        isTimerUrgent={timer.seconds <= 60}
        onExit={() => setDialog('exit')}
      />

      <div className={styles.layout}>
        <div className={styles.main}>
          {isExpired && (
            <p className={styles.banner} role="note">
              <TimerOff size={18} aria-hidden="true" />
              The time limit has ended. Your saved answers can still be submitted — do that now.
            </p>
          )}

          {resumed && (
            <p className={`${styles.banner} ${styles.resumeBanner}`} role="status">
              <History size={18} aria-hidden="true" />
              Your saved answers were restored on this device.
            </p>
          )}

          {warnings.length > 0 && (
            <div className={`${styles.banner} ${styles.warningBanner}`} role="note">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>How this set was produced</strong>
                <ul>
                  {warnings.slice(0, 4).map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {question ? (
            <QuizQuestion
              question={question}
              index={currentIndex}
              total={questions.length}
              answer={answers[question.id]}
              onAnswerChange={(value) => setAnswer(question.id, value)}
              capabilities={attempt.capabilities ?? {}}
            />
          ) : (
            <EmptyState
              icon={AlertTriangle}
              title="This assessment has no questions"
              description="Start a new assessment to continue practising."
              action={<Button to="/practice/quiz-setup">New assessment</Button>}
            />
          )}

          <div className={styles.navRow}>
            <Button
              variant="secondary"
              icon={ChevronLeft}
              onClick={() => setCurrentIndex((index) => index - 1)}
              disabled={currentIndex === 0}
            >
              Previous
            </Button>
            {currentIndex < questions.length - 1 ? (
              <Button iconRight={ChevronRight} onClick={() => setCurrentIndex((index) => index + 1)}>
                Next
              </Button>
            ) : (
              <Button onClick={() => setDialog('submit')}>Review &amp; submit</Button>
            )}
          </div>
        </div>

        <QuizNavigator
          questions={questions}
          answers={answers}
          currentIndex={currentIndex}
          onSelect={setCurrentIndex}
          onSubmit={() => setDialog('submit')}
        />
      </div>

      <ConfirmDialog
        isOpen={dialog === 'submit'}
        title="Submit your assessment?"
        confirmLabel="Submit"
        onConfirm={() => handleSubmit(false)}
        onCancel={() => setDialog(null)}
      >
        {unansweredCount === 0
          ? 'All questions are answered. You cannot change answers after submitting.'
          : `${unansweredCount} question${unansweredCount > 1 ? 's are' : ' is'} still unanswered. Unanswered questions score zero.`}
        {attempt.capabilities?.codingEvaluation === false &&
          questions.some((item) => item.format === 'coding') &&
          ' Coding questions cannot be scored until the server sandbox is configured.'}
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={dialog === 'exit'}
        title="Leave the assessment?"
        confirmLabel="Leave and keep my draft"
        tone="danger"
        onConfirm={() => {
          showToast('Progress saved on this device. The timer keeps running.', 'info');
          navigate('/practice/quiz-setup');
        }}
        onCancel={() => setDialog(null)}
      >
        Your answers stay saved on this device and this attempt can be resumed from the setup page. The
        countdown continues while you are away.
      </ConfirmDialog>
    </div>
  );
}
