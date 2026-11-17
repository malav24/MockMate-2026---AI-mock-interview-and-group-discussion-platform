import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * useInterviewSession — all the state of a live mock interview.
 *
 * It manages:
 *   - which question is shown and navigation between questions
 *   - the recording state: 'idle' → 'recording' ⇄ 'paused'
 *   - each answer's transcript
 *       live mode:    live captions while speaking (passed to submitAnswer),
 *                     then Whisper's transcript from the server replaces them
 *                     through applyTranscript()
 *       offline mode: each question's sample answer appears word by word
 *   - live metrics: speaking time, words, pace and filler words
 */

const WORD_INTERVAL_MS = 420; // ≈ 140 words per minute
const FILLER_WORDS = ['um', 'uh', 'basically', 'like', 'actually'];

/** Splits a transcript into words. */
function splitWords(text = '') {
  return text.split(/\s+/).filter(Boolean);
}

/** Counts filler words, including the two-word filler "you know". */
export function countFillerWords(text = '') {
  const words = splitWords(text.toLowerCase().replace(/[.,!?;:]/g, ''));
  return words.reduce((count, word, index) => {
    if (FILLER_WORDS.includes(word)) return count + 1;
    if (word === 'know' && words[index - 1] === 'you') return count + 1;
    return count;
  }, 0);
}

export function useInterviewSession(questions = [], { isLive = false } = {}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [recordingStatus, setRecordingStatus] = useState('idle');
  const [liveWordCount, setLiveWordCount] = useState(0); // words of the current answer shown so far
  const [speakingMs, setSpeakingMs] = useState(0);       // total speaking time this session
  const [answers, setAnswers] = useState({});            // { [questionId]: { transcript, submittedAt, isTranscribing } }
  const [answerMs, setAnswerMs] = useState(0);           // length of the answer being recorded
  const tickRef = useRef(null);

  const currentQuestion = questions[currentIndex];
  const demoWords = useMemo(
    () => (isLive ? [] : splitWords(currentQuestion?.demoTranscript)),
    [currentQuestion, isLive],
  );
  const liveTranscript = demoWords.slice(0, liveWordCount).join(' ');
  const isTranscriptComplete = liveWordCount >= demoWords.length;

  /* While recording, count speaking time (and, offline, reveal the next word). */
  useEffect(() => {
    if (recordingStatus !== 'recording') return undefined;
    tickRef.current = setInterval(() => {
      setSpeakingMs((ms) => ms + WORD_INTERVAL_MS);
      setAnswerMs((ms) => ms + WORD_INTERVAL_MS);
      if (!isLive) setLiveWordCount((count) => Math.min(count + 1, demoWords.length));
    }, WORD_INTERVAL_MS);
    return () => clearInterval(tickRef.current);
  }, [recordingStatus, demoWords.length, isLive]);

  /* ---- Recording controls ---- */
  const startRecording = useCallback(() => {
    setLiveWordCount(0);
    setAnswerMs(0);
    setRecordingStatus('recording');
  }, []);
  const pauseRecording = useCallback(() => setRecordingStatus('paused'), []);
  const resumeRecording = useCallback(() => setRecordingStatus('recording'), []);

  const canSubmit = recordingStatus !== 'idle' && (isLive ? answerMs >= 1000 : liveWordCount > 0);

  /**
   * Saves the current answer and moves to the next unanswered question.
   * @param {string} [liveCaption] live mode: the captions shown while speaking
   */
  const submitAnswer = useCallback((liveCaption = '') => {
    if (!currentQuestion || !canSubmit) return;
    setAnswers((previous) => ({
      ...previous,
      [currentQuestion.id]: {
        transcript: isLive ? liveCaption : liveTranscript,
        submittedAt: Date.now(),
        isTranscribing: isLive,
      },
    }));
    setRecordingStatus('idle');
    setLiveWordCount(0);
    setAnswerMs(0);
    setCurrentIndex((index) => Math.min(index + 1, questions.length - 1));
  }, [currentQuestion, canSubmit, liveTranscript, isLive, questions.length]);

  /** Live mode: stores Whisper's transcript (keeps the captions if Whisper heard nothing). */
  const applyTranscript = useCallback((questionId, transcript) => {
    setAnswers((previous) =>
      previous[questionId]
        ? {
            ...previous,
            [questionId]: {
              ...previous[questionId],
              transcript: transcript || previous[questionId].transcript || '',
              isTranscribing: false,
            },
          }
        : previous,
    );
  }, []);

  /* ---- Navigation (only allowed when not recording) ---- */
  const goToQuestion = useCallback(
    (index) => {
      if (recordingStatus === 'recording' || index < 0 || index >= questions.length) return;
      setRecordingStatus('idle');
      setLiveWordCount(0);
      setAnswerMs(0);
      setCurrentIndex(index);
    },
    [recordingStatus, questions.length],
  );
  const goToNext = useCallback(() => goToQuestion(currentIndex + 1), [goToQuestion, currentIndex]);
  const goToPrevious = useCallback(() => goToQuestion(currentIndex - 1), [goToQuestion, currentIndex]);

  /* ---- Derived live metrics ---- */
  const submittedTranscripts = Object.values(answers).map((answer) => answer.transcript);
  const allSpokenText = [...submittedTranscripts, liveTranscript].join(' ');
  const totalWords = splitWords(allSpokenText).length;
  const speakingSeconds = Math.round(speakingMs / 1000);
  const paceWpm = speakingSeconds >= 3 ? Math.round((totalWords / speakingMs) * 60000) : 0;
  const fillerWordCount = countFillerWords(allSpokenText);

  const answeredCount = Object.keys(answers).length;
  const savedAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;

  return {
    currentIndex,
    currentQuestion,
    answers,
    savedAnswer,
    answeredCount,
    isAllAnswered: questions.length > 0 && answeredCount === questions.length,
    recordingStatus,
    liveTranscript,
    isTranscriptComplete,
    answerSeconds: Math.round(answerMs / 1000),
    canSubmit,
    metrics: { speakingSeconds, paceWpm, fillerWordCount, totalWords },
    startRecording,
    pauseRecording,
    resumeRecording,
    submitAnswer,
    applyTranscript,
    goToNext,
    goToPrevious,
    goToQuestion,
  };
}
