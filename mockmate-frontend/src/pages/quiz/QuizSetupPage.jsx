import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  FileText,
  Info,
  Layers3,
  ListChecks,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import PageHeader from '@/components/common/PageHeader';
import PageTransition from '@/components/common/PageTransition';
import Button from '@/components/common/Button';
import SegmentedControl from '@/components/common/SegmentedControl';
import StatusBadge from '@/components/common/StatusBadge';
import { TextField, ToggleSwitch } from '@/components/common/FormField';
import QuizAnalyticsPanel from '@/features/quiz/QuizAnalyticsPanel';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import { useToast } from '@/context/ToastContext';
import { getQuizCatalog, generateQuiz } from '@/services/quizService';
import { getSavedResume } from '@/services/resumeService';
import {
  QUIZ_CATALOG,
  FORMAT_ORDER,
  formatsSupportedBy,
  topicBelongsTo,
} from '@/data/quizCatalog';
import { listStorageKeys, readStorage, STORAGE_KEYS } from '@/utils/storage';
import styles from './QuizSetupPage.module.css';

const DIFFICULTY_OPTIONS = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
  { value: 'mixed', label: 'Mixed' },
];
const DISTRIBUTION_OPTIONS = [
  { value: 'balanced', label: 'Balanced' },
  { value: 'custom', label: 'Custom' },
];
const BASIS_OPTIONS = [
  { value: 'general', label: 'General knowledge' },
  { value: 'resume', label: 'From my resume' },
];

const DEFAULTS = {
  categories: ['aptitude'],
  questionCount: 10,
  difficulty: 'mixed',
  formats: ['mcq'],
  durationMinutes: 15,
  language: 'python',
  basis: 'general',
  distribution: 'balanced',
};

function balancedSplit(categories, count) {
  const base = Math.floor(count / categories.length);
  const remainder = count % categories.length;
  return Object.fromEntries(
    categories.map((category, index) => [category, base + (index < remainder ? 1 : 0)]),
  );
}

function getDraftList() {
  return listStorageKeys(STORAGE_KEYS.quizDraftPrefix)
    .map((quizId) => {
      const draft = readStorage(`${STORAGE_KEYS.quizDraftPrefix}${quizId}`, null);
      return draft
        ? {
            quizId,
            savedAt: draft.savedAt,
            answered: Object.keys(draft.answers ?? {}).length,
          }
        : null;
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.savedAt ?? 0) - new Date(a.savedAt ?? 0));
}

function formatSavedAt(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : 'saved earlier';
}

/**
 * Quiz setup screen. Every option here maps to the backend's validated
 * generation config. The backend rejects incompatible combinations, and the
 * UI disables them up front so students see the reason before generating.
 */
export default function QuizSetupPage() {
  useDocumentTitle('Quiz setup');
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [catalog, setCatalog] = useState(QUIZ_CATALOG);
  const [capabilities, setCapabilities] = useState(null);
  const [categories, setCategories] = useState(['aptitude']);
  const [topics, setTopics] = useState([]);
  const [customTopic, setCustomTopic] = useState('');
  const [questionCount, setQuestionCount] = useState(10);
  const [difficulty, setDifficulty] = useState('mixed');
  const [formats, setFormats] = useState(['mcq']);
  const [allowMultiSelect, setAllowMultiSelect] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [language, setLanguage] = useState('python');
  const [basis, setBasis] = useState('general');
  const [distribution, setDistribution] = useState('balanced');
  const [categoryDistribution, setCategoryDistribution] = useState({ aptitude: 10 });
  const [resume, setResume] = useState(getSavedResume);
  const [drafts, setDrafts] = useState(getDraftList);
  const [error, setError] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    getQuizCatalog()
      .then((data) => {
        if (!isCurrent) return;
        setCatalog({ ...QUIZ_CATALOG, ...data });
        setCapabilities(data.capabilities ?? null);
      })
      .catch(() => {
        // The local catalogue is complete; generation errors still surface clearly.
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    if (distribution === 'custom') setCategoryDistribution(balancedSplit(categories, questionCount));
  }, [categories, questionCount, distribution]);

  const limits = catalog.limits ?? QUIZ_CATALOG.limits;
  const supportedFormats = useMemo(() => formatsSupportedBy(categories), [categories, catalog]);
  const distributionTotal = Object.values(categoryDistribution).reduce((sum, value) => sum + Number(value || 0), 0);
  const distributionValid = distributionTotal === questionCount;
  const resumeReady = Boolean(resume?.analysis);
  const formatMeta = catalog.formats ?? {};

  function isKnownTopic(topicId) {
    return catalog.categories.some((category) => category.topics.some((topic) => topic.id === topicId));
  }

  function toggleCategory(categoryId) {
    setCategories((current) => {
      const next = current.includes(categoryId)
        ? current.filter((id) => id !== categoryId)
        : [...current, categoryId];
      if (!next.length) return current; // at least one category is required
      const allowed = formatsSupportedBy(next);
      setFormats((previous) => {
        const kept = previous.filter((format) => allowed.includes(format));
        if (kept.length) return kept;
        const fallback = catalog.categories.find((category) => category.id === next[0]);
        return fallback?.defaultFormats ? [...fallback.defaultFormats] : ['mcq'];
      });
      setTopics((previous) =>
        previous.filter((topic) => !isKnownTopic(topic) || next.some((id) => topicBelongsTo(topic, id))),
      );
      return next;
    });
  }

  function toggleFormat(formatId) {
    setFormats((current) => {
      if (current.includes(formatId)) {
        if (formatId === 'mcq') setAllowMultiSelect(false);
        return current.filter((format) => format !== formatId);
      }
      if (!supportedFormats.includes(formatId)) return current;
      return [...FORMAT_ORDER.filter((format) => current.includes(format) || format === formatId)];
    });
  }

  function toggleTopic(topicId) {
    setTopics((current) =>
      current.includes(topicId) ? current.filter((topic) => topic !== topicId) : [...current, topicId],
    );
  }

  function resetForm() {
    setCategories(DEFAULTS.categories);
    setTopics([]);
    setCustomTopic('');
    setQuestionCount(DEFAULTS.questionCount);
    setDifficulty(DEFAULTS.difficulty);
    setFormats(DEFAULTS.formats);
    setAllowMultiSelect(false);
    setDurationMinutes(DEFAULTS.durationMinutes);
    setLanguage(DEFAULTS.language);
    setBasis(DEFAULTS.basis);
    setDistribution(DEFAULTS.distribution);
    setCategoryDistribution(balancedSplit(DEFAULTS.categories, DEFAULTS.questionCount));
    setDrafts(getDraftList());
    setError('');
  }

  function addCustomTopic() {
    const label = customTopic.trim().replace(/,+$/, '').slice(0, 80);
    if (!label || topics.length >= 12) return;
    if (topics.some((topic) => topic.toLowerCase() === label.toLowerCase())) {
      setCustomTopic('');
      return;
    }
    setTopics((current) => [...current, label]);
    setCustomTopic('');
  }

  async function handleGenerate(event) {
    event.preventDefault();
    setError('');
    if (distribution === 'custom' && !distributionValid) {
      setError(`Category counts must add up to ${questionCount} questions (currently ${distributionTotal}).`);
      return;
    }
    setIsGenerating(true);
    try {
      const attempt = await generateQuiz({
        category: categories[0],
        categories,
        topics,
        questionCount,
        difficulty,
        formats,
        allowMultiSelect,
        durationSeconds: durationMinutes * 60,
        language,
        basis,
        distribution,
        categoryDistribution: distribution === 'custom' ? categoryDistribution : {},
      });
      navigate(`/session/quiz/${attempt.quizId}`);
    } catch (generationError) {
      const message = generationError?.message ?? 'Quiz generation failed. Please try again.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setIsGenerating(false);
    }
  }

  const shortAnswerUnavailable = capabilities?.shortAnswerEvaluation === false;
  const codingUnavailable = capabilities?.codingEvaluation === false;
  const geminiUnavailable = capabilities && capabilities.gemini === false;

  return (
    <PageTransition>
      <PageHeader
        eyebrow="Practice · Quiz & Aptitude"
        title="Set up your assessment"
        description="Choose the categories, question formats and difficulty. Every question is generated for this attempt and graded on the server."
        actions={<Button variant="secondary" icon={RotateCcw} onClick={resetForm}>Reset form</Button>}
      />

      {drafts.length > 0 && (
        <section className={styles.resumePanel} aria-labelledby="resume-quiz-title">
          <div>
            <h2 id="resume-quiz-title">Continue an assessment</h2>
            <p>You have saved answers on this device. The remaining time comes from the server.</p>
          </div>
          <ul>
            {drafts.slice(0, 4).map((draft) => (
              <li key={draft.quizId}>
                <Button to={`/session/quiz/${draft.quizId}`} variant="soft" size="sm" iconRight={ArrowRight}>
                  {draft.quizId} · {draft.answered} answered · {formatSavedAt(draft.savedAt)}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {geminiUnavailable && (
        <div className={styles.notice} role="note">
          {capabilities?.offline ? <Info size={18} aria-hidden="true" /> : <AlertTriangle size={18} aria-hidden="true" />}
          <div>
            <strong>AI generation is not available right now</strong>
            <p>
              {capabilities?.offline
                ? 'Offline demo mode includes the curated aptitude MCQ bank. Numerical, written and coding questions, and all Programming/Technical sets, require the live backend.'
                : 'Gemini is not configured on the server. Only the curated aptitude bank can be generated; other choices will return a clear error rather than invented questions.'}
            </p>
          </div>
        </div>
      )}

      <form className={styles.layout} onSubmit={handleGenerate}>
        <div className={styles.config}>
          <fieldset className={styles.group}>
            <legend><Layers3 size={16} aria-hidden="true" /> Categories</legend>
            <p className={styles.groupHint}>Pick one or more areas. Question counts are split evenly unless you customise them.</p>
            <div className={styles.cardGrid}>
              {catalog.categories.map((category) => {
                const selected = categories.includes(category.id);
                return (
                  <button
                    key={category.id}
                    type="button"
                    className={`${styles.card} ${selected ? styles.cardSelected : ''}`}
                    onClick={() => toggleCategory(category.id)}
                    aria-pressed={selected}
                  >
                    <span className={styles.cardTop}>
                      <strong>{category.label}</strong>
                      {selected && <Check size={16} aria-hidden="true" />}
                    </span>
                    <span className={styles.cardDescription}>{category.description}</span>
                    <span className={styles.cardFormats}>
                      {(category.formats ?? []).map((format) => formatMeta[format]?.shortLabel ?? format).join(' · ')}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className={styles.group}>
            <legend><ListChecks size={16} aria-hidden="true" /> Topics</legend>
            <p className={styles.groupHint}>Optional — leave empty to cover the whole category. Choose at most 12.</p>
            {categories.map((categoryId) => {
              const category = catalog.categories.find((item) => item.id === categoryId);
              if (!category) return null;
              return (
                <div key={categoryId} className={styles.topicGroup}>
                  <h3>{category.label}</h3>
                  <div className={styles.chips}>
                    {category.topics.map((topic) => (
                      <button
                        key={topic.id}
                        type="button"
                        className={`${styles.chip} ${topics.includes(topic.id) ? styles.chipActive : ''}`}
                        onClick={() => toggleTopic(topic.id)}
                        aria-pressed={topics.includes(topic.id)}
                      >
                        {topic.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            <div className={styles.customTopic}>
              <TextField
                label="Custom topic"
                optional
                hint="Add a specific topic from your syllabus or resume, then press Enter."
                value={customTopic}
                maxLength={80}
                disabled={topics.length >= 12}
                onChange={(event) => setCustomTopic(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ',') {
                    event.preventDefault();
                    addCustomTopic();
                  }
                }}
              />
              <Button
                variant="secondary"
                icon={Plus}
                onClick={addCustomTopic}
                disabled={!customTopic.trim() || topics.length >= 12}
              >
                Add
              </Button>
            </div>
            {topics.length > 0 && (
              <div className={styles.chips}>
                {topics.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    className={`${styles.chip} ${styles.chipActive}`}
                    onClick={() => toggleTopic(topic)}
                    aria-label={`Remove ${topic}`}
                  >
                    {topic} <X size={13} aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </fieldset>

          <fieldset className={styles.group}>
            <legend><Sparkles size={16} aria-hidden="true" /> Question formats</legend>
            <div className={styles.formatGrid}>
              {FORMAT_ORDER.filter((format) => formatMeta[format]).map((format) => {
                const meta = formatMeta[format];
                const disabled = !supportedFormats.includes(format);
                const selected = formats.includes(format);
                return (
                  <label
                    key={format}
                    className={`${styles.formatCard} ${selected ? styles.formatSelected : ''} ${disabled ? styles.formatDisabled : ''}`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={selected}
                      disabled={disabled}
                      onChange={() => toggleFormat(format)}
                    />
                    <span className={styles.formatTop}>
                      <strong>{meta.label}</strong>
                      {selected && <Check size={15} aria-hidden="true" />}
                    </span>
                    <span className={styles.cardDescription}>{meta.description}</span>
                    {disabled && <span className={styles.disabledReason}>Not available for every selected category</span>}
                    {format === 'short_answer' && shortAnswerUnavailable && (
                      <span className={styles.disabledReason}>Grading unavailable — excluded from the score</span>
                    )}
                    {format === 'coding' && codingUnavailable && (
                      <span className={styles.disabledReason}>Sandbox unavailable — excluded from the score</span>
                    )}
                  </label>
                );
              })}
            </div>
            <div className={styles.toggleRow}>
              <ToggleSwitch
                label="Allow multi-select MCQ"
                description="About a quarter of MCQs may have more than one correct option."
                checked={allowMultiSelect}
                disabled={!formats.includes('mcq') || !formatMeta.mcq?.supportsMultiSelect}
                onChange={(checked) => setAllowMultiSelect(checked)}
              />
            </div>
          </fieldset>

          <fieldset className={styles.group}>
            <legend><Clock size={16} aria-hidden="true" /> Difficulty &amp; timing</legend>
            <div className={styles.fieldGrid}>
              <div>
                <p className={styles.fieldLabel}>Difficulty</p>
                <SegmentedControl
                  label="Question difficulty"
                  options={DIFFICULTY_OPTIONS}
                  value={difficulty}
                  onChange={setDifficulty}
                  fullWidth
                />
                <p className={styles.groupHint}>{catalog.difficulties?.[difficulty]}</p>
              </div>
              <TextField
                label="Question count"
                type="number"
                min={limits.minQuestions}
                max={limits.maxQuestions}
                value={questionCount}
                hint={`Between ${limits.minQuestions} and ${limits.maxQuestions} questions`}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setQuestionCount(Number.isFinite(value) ? value : limits.minQuestions);
                }}
              />
              <TextField
                label="Duration (minutes)"
                type="number"
                min={Math.ceil(limits.minDurationSeconds / 60)}
                max={Math.floor(limits.maxDurationSeconds / 60)}
                value={durationMinutes}
                hint="Auto-submits when time runs out"
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setDurationMinutes(Number.isFinite(value) ? value : 15);
                }}
              />
              <label className={styles.selectWrapper}>
                <span className={styles.fieldLabel}>Language (coding questions)</span>
                <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                  {(catalog.languages ?? []).map((item) => (
                    <option key={item.id} value={item.id}>{item.label}</option>
                  ))}
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset className={styles.group}>
            <legend><FileText size={16} aria-hidden="true" /> Question source</legend>
            <SegmentedControl
              label="Question source"
              options={BASIS_OPTIONS.map((option) => ({
                ...option,
                disabled: option.value === 'resume' && !resumeReady,
              }))}
              value={basis}
              onChange={setBasis}
              fullWidth
            />
            {basis === 'resume' && resumeReady && (
              <p className={styles.resumeNote}>
                <Check size={15} aria-hidden="true" />
                Using {resume.fileName ?? 'your saved resume'}. Only relevant extracted skills and topics are sent to Gemini —
                you can narrow them with the topic selection above.
              </p>
            )}
            {basis === 'resume' && !resumeReady && (
              <p className={styles.warningNote}>
                <AlertTriangle size={15} aria-hidden="true" />
                No analysed resume found. <Button variant="ghost" size="sm" to="/resume">Upload one</Button> or choose general
                knowledge.
              </p>
            )}
            {basis === 'general' && resumeReady && (
              <p className={styles.groupHint}>Your saved resume will not be used for this assessment.</p>
            )}
          </fieldset>

          {categories.length > 1 && (
            <fieldset className={styles.group}>
              <legend><Layers3 size={16} aria-hidden="true" /> Category distribution</legend>
              <SegmentedControl
                label="Category distribution"
                options={DISTRIBUTION_OPTIONS}
                value={distribution}
                onChange={setDistribution}
                fullWidth
              />
              {distribution === 'custom' ? (
                <div className={styles.distribution}>
                  {categories.map((categoryId) => (
                    <TextField
                      key={categoryId}
                      label={catalog.categories.find((category) => category.id === categoryId)?.label ?? categoryId}
                      type="number"
                      min={1}
                      max={questionCount}
                      value={categoryDistribution[categoryId] ?? 1}
                      onChange={(event) =>
                        setCategoryDistribution((current) => ({
                          ...current,
                          [categoryId]: Number(event.target.value) || 0,
                        }))
                      }
                    />
                  ))}
                  <p className={distributionValid ? styles.resumeNote : styles.warningNote}>
                    {distributionValid
                      ? `Total: ${distributionTotal} questions — ready to generate.`
                      : `Total is ${distributionTotal}, but the assessment has ${questionCount} questions.`}
                  </p>
                </div>
              ) : (
                <p className={styles.groupHint}>
                  {Object.entries(balancedSplit(categories, questionCount))
                    .map(([id, count]) => `${catalog.categories.find((category) => category.id === id)?.label ?? id}: ${count}`)
                    .join(' · ')}
                </p>
              )}
            </fieldset>
          )}
        </div>

        <aside className={styles.summary}>
          <h2>Ready to generate</h2>
          <ul className={styles.summaryList}>
            <li><span>Areas</span><strong>{categories.length}</strong></li>
            <li><span>Questions</span><strong>{questionCount}</strong></li>
            <li><span>Formats</span><strong>{formats.length}</strong></li>
            <li><span>Duration</span><strong>{durationMinutes} min</strong></li>
            <li><span>Source</span><strong>{basis === 'resume' ? 'Resume' : 'General'}</strong></li>
          </ul>

          {error && (
            <div className={styles.errorBanner} role="alert">
              <AlertTriangle size={17} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" size="lg" fullWidth isLoading={isGenerating} icon={Sparkles}>
            Generate assessment
          </Button>
          <p className={styles.summaryNote}>
            Questions and grading keys stay on the server. Hidden coding tests and answer keys are never shown during the
            assessment.
          </p>
          <Button variant="secondary" fullWidth to="/session/quiz">
            Use the original 10-question aptitude round
          </Button>
          <div className={styles.statusBadges}>
            <StatusBadge tone={capabilities?.gemini ? 'success' : 'warning'}>
              {capabilities ? (capabilities.gemini ? 'Gemini connected' : 'Gemini unavailable') : 'Checking capabilities…'}
            </StatusBadge>
            <StatusBadge tone={capabilities?.codingEvaluation ? 'success' : 'warning'}>
              {capabilities?.codingEvaluation ? 'Code runner ready' : 'Code runner unavailable'}
            </StatusBadge>
          </div>
        </aside>
      </form>

      <section className={styles.progress} aria-labelledby="quiz-progress-title">
        <h2 id="quiz-progress-title">Your quiz progress</h2>
        <QuizAnalyticsPanel compact />
      </section>
    </PageTransition>
  );
}
