import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ListChecks, Clock, Ban } from 'lucide-react';
import Button from '@/components/common/Button';
import Loader from '@/components/common/Loader';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import SessionTopBar from '@/features/session/SessionTopBar';
import QuizQuestion from '@/features/quiz/QuizQuestion';
import QuizNavigator from '@/features/quiz/QuizNavigator';
import ModeIllustration from '@/features/practice/ModeIllustration';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useTimer } from '@/hooks/useTimer';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import { getQuiz, submitQuiz } from '@/services/quizService';
import { formatDuration } from '@/utils/formatters';
import styles from './QuizPage.module.css';

/**
 * Quiz & Aptitude workspace.
 * Stages: loading → intro → in progress → submitting → scorecard.
 * When the countdown reaches zero the quiz is submitted automatically.
 */
export default function QuizPage() {
  useDocumentTitle('Quiz & Aptitude');
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { [questionId]: optionIndex }
  const [dialog, setDialog] = useState(null); // 'submit' | 'exit' | null
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Refs let the timer's expiry callback read the latest answers and time.
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const timerSecondsRef = useRef(0);

  const handleSubmit = useCallback(
    async (isAutoSubmit = false) => {
      setIsSubmitting(true);
      setDialog(null);
      if (isAutoSubmit) showToast('Time is up — your answers were submitted.', 'info');
      const result = await submitQuiz({
        quizId: quiz.quizId,
        answers: answersRef.current,
        durationSeconds: quiz.durationSeconds - timerSecondsRef.current,
        domainId: user.assignedDomainId,
      });
      navigate(`/results/${result.id}`, { replace: true });
    },
    [quiz, user.assignedDomainId, navigate, showToast],
  );

  const timer = useTimer({
    direction: 'down',
    initialSeconds: quiz?.durationSeconds ?? 900,
    onExpire: () => handleSubmit(true),
  });
  timerSecondsRef.current = timer.seconds;

  useEffect(() => {
    let isCurrent = true;
    getQuiz().then((data) => isCurrent && setQuiz(data));
    return () => {
      isCurrent = false;
    };
  }, []);

  function handleStart() {
    setHasStarted(true);
    timer.start();
  }

  function selectAnswer(optionIndex) {
    const questionId = quiz.questions[currentIndex].id;
    setAnswers((current) => ({ ...current, [questionId]: optionIndex }));
  }

  if (!quiz) return <Loader fullPage label="Loading assessment…" />;
  if (isSubmitting) return <Loader fullPage label="Scoring your answers…" />;

  if (!hasStarted) {
    return (
      <div className={styles.intro}>
        <ModeIllustration mode="quiz" className={styles.introIllustration} />
        <p className="eyebrow">Quiz &amp; Aptitude</p>
        <h1 className={styles.introTitle}>Mixed aptitude assessment</h1>
        <ul className={styles.introFacts}>
          <li><ListChecks size={18} aria-hidden="true" /> {quiz.questions.length} multiple-choice questions</li>
          <li><Clock size={18} aria-hidden="true" /> {formatDuration(quiz.durationSeconds)} time limit — auto-submits at zero</li>
          <li><Ban size={18} aria-hidden="true" /> No negative marking · 10 points per correct answer</li>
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

  const question = quiz.questions[currentIndex];
  const unansweredCount = quiz.questions.length - Object.keys(answers).length;

  return (
    <div>
      <SessionTopBar
        title="Quiz & Aptitude"
        subtitle="Quantitative · Logical · Verbal"
        seconds={timer.seconds}
        timerLabel="Time left"
        isTimerUrgent={timer.seconds <= 60}
        onExit={() => setDialog('exit')}
      />

      <div className={styles.layout}>
        <div className={styles.main}>
          <QuizQuestion
            question={question}
            index={currentIndex}
            total={quiz.questions.length}
            selectedIndex={answers[question.id]}
            onSelect={selectAnswer}
          />
          <div className={styles.navRow}>
            <Button
              variant="secondary"
              icon={ChevronLeft}
              onClick={() => setCurrentIndex((index) => index - 1)}
              disabled={currentIndex === 0}
            >
              Previous
            </Button>
            {currentIndex < quiz.questions.length - 1 ? (
              <Button iconRight={ChevronRight} onClick={() => setCurrentIndex((index) => index + 1)}>
                Next
              </Button>
            ) : (
              <Button onClick={() => setDialog('submit')}>Review &amp; submit</Button>
            )}
          </div>
        </div>

        <QuizNavigator
          questions={quiz.questions}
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
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={dialog === 'exit'}
        title="Exit the assessment?"
        confirmLabel="Exit without submitting"
        tone="danger"
        onConfirm={() => navigate('/practice')}
        onCancel={() => setDialog(null)}
      >
        Your answers will be discarded.
      </ConfirmDialog>
    </div>
  );
}
