import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Flag, AlertTriangle } from 'lucide-react';
import Button from '@/components/common/Button';
import Loader from '@/components/common/Loader';
import EmptyState from '@/components/common/EmptyState';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import SessionTopBar from '@/features/session/SessionTopBar';
import InterviewQuestion from '@/features/interview/InterviewQuestion';
import InterviewControls from '@/features/interview/InterviewControls';
import InterviewMetrics from '@/features/interview/InterviewMetrics';
import InterviewTranscript from '@/features/interview/InterviewTranscript';
import WebcamPreview from '@/features/interview/WebcamPreview';
import QuestionProgress from '@/features/interview/QuestionProgress';
import { useAuth } from '@/context/AuthContext';
import { useTimer } from '@/hooks/useTimer';
import { useInterviewSession } from '@/hooks/useInterviewSession';
import { useFrameSampler } from '@/hooks/useFrameSampler';
import { useLiveCaptions } from '@/hooks/useLiveCaptions';
import { useSpeakText } from '@/hooks/useSpeakText';
import { useMediaStream } from '@/hooks/useMediaStream';
import { useAnswerRecorder } from '@/hooks/useAnswerRecorder';
import { useTabIntegrity } from '@/hooks/useTabIntegrity';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import {
  createInterviewSession,
  completeInterview,
  submitAnswerAudio,
  submitPresenceFrame,
} from '@/services/interviewService';
import { USE_MOCK_API } from '@/services/apiClient';
import { getDomainById } from '@/data/domains';
import styles from './InterviewPage.module.css';

/** Used if the page is opened directly without going through setup. */
function getDefaultConfig(user) {
  return {
    domainId: user.assignedDomainId,
    difficulty: 'intermediate',
    difficultyLabel: 'Intermediate',
    basis: 'domain',
    questionCount: 5,
    instructions: '',
  };
}

/**
 * Live Interview workspace.
 *
 * Responsibilities of this page (everything else lives in features/interview):
 *  - create the session (questions) through interviewService
 *  - own the timer, camera / microphone, answer recording, tab-integrity
 *    and session hooks
 *  - send each recorded answer to the speech service
 *  - handle Finish and Exit (with confirmation dialogs)
 */
export default function InterviewPage() {
  useDocumentTitle('Live interview');
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [config] = useState(() => location.state?.config ?? getDefaultConfig(user));
  const [session, setSession] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [dialog, setDialog] = useState(null); // 'exit' | 'finish' | null
  const [isFinishing, setIsFinishing] = useState(false);

  const media = useMediaStream();
  const recorder = useAnswerRecorder(media.stream);
  const timer = useTimer({ direction: 'up' });
  const interview = useInterviewSession(session?.questions ?? [], { isLive: !USE_MOCK_API });
  const tabSwitchCount = useTabIntegrity(Boolean(session) && !isFinishing);
  const [presence, setPresence] = useState(null); // latest YOLO + OpenCV signals
  const pendingUploads = useRef(new Set());
  const isLive = !USE_MOCK_API;
  const captions = useLiveCaptions();
  const voice = useSpeakText();
  const readAloud = user.preferences?.readQuestionsAloud !== false;

  // The interviewer reads each new question aloud.
  const { speak, cancel: cancelSpeech } = voice;
  const questionText = interview.currentQuestion?.text;
  useEffect(() => {
    if (!readAloud || !questionText) return undefined;
    const timerId = setTimeout(() => speak(questionText), 400);
    return () => clearTimeout(timerId);
  }, [questionText, readAloud, speak]);

  // Presence: a camera frame every few seconds → YOLO + OpenCV on the server.
  useFrameSampler({
    stream: media.stream,
    enabled: !USE_MOCK_API && Boolean(session) && !isFinishing,
    intervalMs: 3000,
    onFrame: async (frame) => {
      const signals = await submitPresenceFrame({ sessionId: session.sessionId, frame });
      if (signals) setPresence(signals);
    },
  });

  // 1. Create the interview session (questions) when the page opens.
  useEffect(() => {
    let isCurrent = true;
    createInterviewSession(config)
      .then((createdSession) => {
        if (!isCurrent) return;
        setSession(createdSession);
        timer.start();
      })
      .catch(() => isCurrent && setLoadError(true));
    return () => {
      isCurrent = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  // 2. Turn on the camera preview + microphone.
  useEffect(() => {
    media.requestAccess({ video: true, audio: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 3. The microphone track is only enabled while recording.
  const { setMicrophoneEnabled } = media;
  useEffect(() => {
    setMicrophoneEnabled(interview.recordingStatus === 'recording');
  }, [interview.recordingStatus, setMicrophoneEnabled]);

  /* Recording controls: the session state and the audio recorder move together. */
  function handleStart() {
    cancelSpeech(); // stop reading the question once the student answers
    recorder.start();
    if (isLive) {
      captions.reset();
      captions.start();
    }
    interview.startRecording();
  }

  function handlePause() {
    recorder.pause();
    captions.stop();
    interview.pauseRecording();
  }

  function handleResume() {
    recorder.resume();
    if (isLive) captions.start();
    interview.resumeRecording();
  }

  /** Saves the answer and sends its audio to Whisper for transcription and analysis. */
  async function handleSubmit() {
    const questionId = interview.currentQuestion?.id;
    const liveCaption = captions.text;
    captions.stop();
    captions.reset();
    interview.submitAnswer(liveCaption);
    const audio = await recorder.stop();
    if (USE_MOCK_API || !questionId) return;
    if (!audio) {
      interview.applyTranscript(questionId, '');
      return;
    }
    const upload = submitAnswerAudio({ sessionId: session.sessionId, questionId, audio })
      .then((response) => interview.applyTranscript(questionId, response?.transcript ?? ''))
      .catch(() => interview.applyTranscript(questionId, ''))
      .finally(() => pendingUploads.current.delete(upload));
    pendingUploads.current.add(upload);
  }

  function openDialog(name) {
    if (interview.recordingStatus === 'recording') handlePause();
    setDialog(name);
  }

  function handleExit() {
    recorder.cancel();
    captions.stop();
    cancelSpeech();
    media.stopStream();
    navigate('/practice');
  }

  /** Ends the session and opens the scorecard. */
  async function handleFinish() {
    setIsFinishing(true);
    recorder.cancel();
    captions.stop();
    cancelSpeech();
    timer.pause();
    await Promise.allSettled([...pendingUploads.current]); // every answer is transcribed before scoring
    const result = await completeInterview({
      config: { ...config, sessionId: session.sessionId },
      questions: session.questions,
      answeredCount: interview.answeredCount,
      durationSeconds: timer.seconds,
      fillerWordCount: interview.metrics.fillerWordCount,
      integrityWarnings: tabSwitchCount,
    });
    media.stopStream();
    navigate(`/results/${result.id}`, { replace: true });
  }

  if (loadError) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="We couldn’t start the interview"
        description="Please go back and try again."
        action={<Button to="/practice/interview-setup">Back to setup</Button>}
      />
    );
  }

  if (!session) return <Loader fullPage label="Preparing your questions…" />;

  if (isFinishing) return <Loader fullPage label="Generating your scorecard…" />;

  const { questions } = session;
  const domain = getDomainById(config.domainId);
  const isRecording = interview.recordingStatus === 'recording';

  return (
    <div className={styles.page}>
      <SessionTopBar
        title="AI Mock Interview"
        subtitle={`${domain.name} · ${config.difficultyLabel}`}
        seconds={timer.seconds}
        progress={
          <QuestionProgress
            questions={questions}
            currentIndex={interview.currentIndex}
            answers={interview.answers}
            onSelect={interview.goToQuestion}
            disabled={isRecording}
          />
        }
        primaryAction={
          <Button
            icon={Flag}
            variant={interview.isAllAnswered ? 'primary' : 'secondary'}
            onClick={() => openDialog('finish')}
          >
            Finish
          </Button>
        }
        onExit={() => openDialog('exit')}
      />

      <div className={styles.workspace}>
        <div className={styles.main}>
          <InterviewQuestion
            key={interview.currentQuestion.id}
            question={interview.currentQuestion}
            index={interview.currentIndex}
            total={questions.length}
            isAnswered={Boolean(interview.savedAnswer)}
            canReadAloud={voice.isSupported}
            isSpeaking={voice.isSpeaking}
            onReadAloud={() => (voice.isSpeaking ? cancelSpeech() : speak(interview.currentQuestion.text))}
          />

          <div className={styles.mediaRow}>
            <WebcamPreview
              stream={media.stream}
              cameraStatus={media.status}
              recordingStatus={interview.recordingStatus}
              onRetryCamera={() => media.requestAccess({ video: true, audio: true })}
            />
            <InterviewTranscript
              liveTranscript={isLive ? captions.text : interview.liveTranscript}
              hasLiveCaptions={captions.isSupported}
              savedTranscript={interview.savedAnswer?.transcript}
              isTranscribing={Boolean(interview.savedAnswer?.isTranscribing)}
              isLive={isLive}
              answerSeconds={interview.answerSeconds}
              recordingStatus={interview.recordingStatus}
            />
          </div>

          <InterviewControls
            recordingStatus={interview.recordingStatus}
            isAnswered={Boolean(interview.savedAnswer)}
            canSubmit={interview.canSubmit}
            hasPrevious={interview.currentIndex > 0}
            hasNext={interview.currentIndex < questions.length - 1}
            onStart={handleStart}
            onPause={handlePause}
            onResume={handleResume}
            onSubmit={handleSubmit}
            onPrevious={interview.goToPrevious}
            onNext={interview.goToNext}
          />
        </div>

        <InterviewMetrics
          metrics={interview.metrics}
          recordingStatus={interview.recordingStatus}
          cameraStatus={media.status}
          presence={presence}
          tabSwitchCount={tabSwitchCount}
          isHidden={user.preferences?.showLiveMetrics === false}
        />
      </div>

      <ConfirmDialog
        isOpen={dialog === 'exit'}
        title="Exit this interview?"
        confirmLabel="Exit without saving"
        tone="danger"
        onConfirm={handleExit}
        onCancel={() => setDialog(null)}
      >
        Your answers in this session will not be scored or saved.
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={dialog === 'finish'}
        title="Finish the interview?"
        confirmLabel="Finish & see scorecard"
        onConfirm={handleFinish}
        onCancel={() => setDialog(null)}
      >
        {interview.isAllAnswered
          ? 'All questions are answered. Your scorecard will be generated now.'
          : `You have answered ${interview.answeredCount} of ${questions.length} questions. Unanswered questions lower your Content score.`}
      </ConfirmDialog>
    </div>
  );
}
