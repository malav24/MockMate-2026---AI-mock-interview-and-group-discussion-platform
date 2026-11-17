import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Play, FileText, BookOpen, AlertTriangle, Minus, Plus } from 'lucide-react';
import PageHeader from '@/components/common/PageHeader';
import PageTransition from '@/components/common/PageTransition';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal';
import SegmentedControl from '@/components/common/SegmentedControl';
import { TextAreaField } from '@/components/common/FormField';
import DomainPicker from '@/features/practice/DomainPicker';
import ReadinessPanel from '@/features/practice/ReadinessPanel';
import FaceRegistration from '@/features/auth/FaceRegistration';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useMediaStream } from '@/hooks/useMediaStream';
import { getSavedResume } from '@/services/resumeService';
import { DIFFICULTY_LEVELS, getDomainById } from '@/data/domains';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import styles from './InterviewSetupPage.module.css';

/** Quick choices, plus a custom number up to MAX_QUESTIONS. */
const PRESET_COUNTS = [3, 5, 8];
const MAX_QUESTIONS = 15;
const QUESTION_COUNT_OPTIONS = [
  ...PRESET_COUNTS.map((count) => ({ value: count, label: `${count} questions` })),
  { value: 'custom', label: 'Custom' },
];

/**
 * Interview setup — a short configuration screen.
 * Left: what to practise (domain, difficulty, basis, length, notes).
 * Right: readiness (camera/mic permission, Face ID) and the Start button.
 * The chosen config is passed to the live interview page via router state.
 */
export default function InterviewSetupPage() {
  useDocumentTitle('Interview setup');
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const media = useMediaStream();
  const [hasResume] = useState(() => Boolean(getSavedResume()));
  const [isFaceModalOpen, setIsFaceModalOpen] = useState(false);

  const [config, setConfig] = useState({
    domainId: user.assignedDomainId,
    difficulty: 'intermediate',
    basis: hasResume ? 'resume' : 'domain',
    questionCount: 5,
    instructions: '',
  });

  const updateConfig = (field) => (value) => setConfig((current) => ({ ...current, [field]: value }));

  // Question count: a preset, or a custom number between 1 and MAX_QUESTIONS.
  const [isCustomCount, setIsCustomCount] = useState(false);
  const setQuestionCount = (count) =>
    updateConfig('questionCount')(Math.min(MAX_QUESTIONS, Math.max(1, Number(count) || 1)));
  function handleCountChoice(choice) {
    if (choice === 'custom') {
      setIsCustomCount(true);
      if (PRESET_COUNTS.includes(config.questionCount)) setQuestionCount(10);
    } else {
      setIsCustomCount(false);
      setQuestionCount(choice);
    }
  }
  const isOutsideAssignedDomain = config.domainId !== user.assignedDomainId;

  async function handleFaceRegistered() {
    await updateUser({ faceRegistered: true });
    setIsFaceModalOpen(false);
    showToast('Face ID registered.', 'success');
  }

  function handleStart() {
    media.stopStream(); // the interview page opens its own camera preview
    const difficultyLabel = DIFFICULTY_LEVELS.find((level) => level.id === config.difficulty)?.label;
    navigate('/session/interview', { state: { config: { ...config, difficultyLabel } } });
  }

  return (
    <PageTransition>
      <PageHeader
        eyebrow="AI Mock Interview"
        title="Set up your interview"
        description="Defaults are already chosen for you — adjust only what you need."
      />

      <div className={styles.layout}>
        <div className={`panel ${styles.config}`}>
          <fieldset className={styles.group}>
            <legend>Domain</legend>
            <DomainPicker
              value={config.domainId}
              assignedDomainId={user.assignedDomainId}
              onChange={updateConfig('domainId')}
            />
            {isOutsideAssignedDomain && (
              <p className={styles.note}>
                <AlertTriangle size={15} aria-hidden="true" />
                You are practising outside your assigned domain ({getDomainById(user.assignedDomainId).name}).
              </p>
            )}
          </fieldset>

          <fieldset className={styles.group}>
            <legend>Difficulty</legend>
            <SegmentedControl
              label="Difficulty"
              value={config.difficulty}
              onChange={updateConfig('difficulty')}
              options={DIFFICULTY_LEVELS.map((level) => ({
                value: level.id,
                label: level.label,
                description: level.description,
              }))}
            />
          </fieldset>

          <fieldset className={styles.group}>
            <legend>Question source</legend>
            <div className={styles.basisGrid} role="radiogroup" aria-label="Question source">
              <button
                type="button"
                role="radio"
                aria-checked={config.basis === 'resume'}
                disabled={!hasResume}
                className={`${styles.basis} ${config.basis === 'resume' ? styles.basisSelected : ''}`}
                onClick={() => updateConfig('basis')('resume')}
              >
                <FileText size={20} aria-hidden="true" />
                <strong>Resume + domain</strong>
                <span>Questions about your projects and experience</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={config.basis === 'domain'}
                className={`${styles.basis} ${config.basis === 'domain' ? styles.basisSelected : ''}`}
                onClick={() => updateConfig('basis')('domain')}
              >
                <BookOpen size={20} aria-hidden="true" />
                <strong>Domain only</strong>
                <span>Core subject and behavioural questions</span>
              </button>
            </div>
            {!hasResume && (
              <p className={styles.note}>
                Resume-based questions need a resume. <Link to="/resume">Upload one</Link>
              </p>
            )}
          </fieldset>

          <fieldset className={styles.group}>
            <legend>Length</legend>
            <SegmentedControl
              label="Number of questions"
              value={isCustomCount ? 'custom' : config.questionCount}
              onChange={handleCountChoice}
              options={QUESTION_COUNT_OPTIONS}
            />
            {isCustomCount && (
              <div className={styles.customCount}>
                <button
                  type="button"
                  className={styles.stepButton}
                  onClick={() => setQuestionCount(config.questionCount - 1)}
                  disabled={config.questionCount <= 1}
                  aria-label="Fewer questions"
                >
                  <Minus size={16} aria-hidden="true" />
                </button>
                <input
                  type="number"
                  className={styles.countInput}
                  min={1}
                  max={MAX_QUESTIONS}
                  value={config.questionCount}
                  onChange={(event) => setQuestionCount(event.target.value)}
                  aria-label="Number of questions"
                />
                <button
                  type="button"
                  className={styles.stepButton}
                  onClick={() => setQuestionCount(config.questionCount + 1)}
                  disabled={config.questionCount >= MAX_QUESTIONS}
                  aria-label="More questions"
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
                <span className={styles.countHint}>Up to {MAX_QUESTIONS} questions</span>
              </div>
            )}
          </fieldset>

          <TextAreaField
            label="Instructions for the interviewer"
            optional
            rows={3}
            placeholder="e.g. Focus on site safety and project management"
            value={config.instructions}
            onChange={(event) => updateConfig('instructions')(event.target.value)}
          />
        </div>

        <aside className={`panel ${styles.side}`} aria-label="Session readiness">
          <h2 className={styles.sideTitle}>Before you start</h2>
          <ReadinessPanel
            media={media}
            faceRegistered={user.faceRegistered}
            onRegisterFace={() => setIsFaceModalOpen(true)}
          />
          <hr className="divider" />
          <dl className="meta-list">
            <div>
              <dt>Domain</dt>
              <dd>{getDomainById(config.domainId).name}</dd>
            </div>
            <div>
              <dt>Questions</dt>
              <dd>
                {config.questionCount} · {config.basis === 'resume' ? 'Resume + domain' : 'Domain only'}
              </dd>
            </div>
            <div>
              <dt>Estimated time</dt>
              <dd>~{config.questionCount * 2 + 2} min</dd>
            </div>
          </dl>
          <Button size="lg" fullWidth icon={Play} onClick={handleStart} className={styles.start}>
            Start interview
          </Button>
        </aside>
      </div>

      <Modal isOpen={isFaceModalOpen} onClose={() => setIsFaceModalOpen(false)} title="Face ID registration">
        <FaceRegistration onComplete={handleFaceRegistered} />
      </Modal>
    </PageTransition>
  );
}
