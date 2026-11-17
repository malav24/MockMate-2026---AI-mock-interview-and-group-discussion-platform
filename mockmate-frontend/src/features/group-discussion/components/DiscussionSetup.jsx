import { useEffect, useState } from 'react';
import { CheckCircle2, Mic, MicOff, Play, Sparkles, TriangleAlert } from 'lucide-react';
import Button from '@/components/common/Button';
import SegmentedControl from '@/components/common/SegmentedControl';
import { AGENT_IDS, AGENTS, MODERATOR } from '../data/agentProfiles';
import { getTopics } from '../services/discussionApi';
import styles from './DiscussionSetup.module.css';

/**
 * Setup screen: topic, difficulty, duration, how it works, microphone
 * check — then Start Group Discussion.
 */
const DIFFICULTIES = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];
const DURATIONS = [
  { value: 5, label: '5 min' },
  { value: 10, label: '10 min' },
  { value: 15, label: '15 min' },
];

const MIC_TEXT = {
  granted: { icon: CheckCircle2, tone: 'ok', text: 'Microphone ready' },
  prompt: { icon: Mic, tone: 'info', text: 'Allow microphone access so you can speak' },
  unknown: { icon: Mic, tone: 'info', text: 'Checking microphone…' },
  denied: { icon: MicOff, tone: 'bad', text: 'Microphone blocked — allow it in the address bar' },
  unavailable: { icon: MicOff, tone: 'bad', text: 'No microphone found' },
};

function capabilityNotes(capabilities) {
  if (!capabilities) return [];
  const notes = [];
  if (capabilities.reasoning !== 'gemini') {
    notes.push('Gemini is not configured on the server, so the agents use built-in talking points instead of live reasoning.');
  }
  if (capabilities.tts !== 'gemini') {
    notes.push('Agent voices will use your browser’s built-in voices (server voices need Gemini on the server).');
  }
  if (capabilities.transcription === 'loading' || capabilities.transcription === 'not loaded') {
    notes.push('Whisper is still loading on the server — your first contribution may take a little longer.');
  } else if (capabilities.transcription !== 'whisper') {
    notes.push('Whisper is unavailable on the server; your speech will be transcribed by the fallback service or the browser’s captions.');
  }
  return notes;
}

export default function DiscussionSetup({ micStatus, onRequestMic, onStart, isStarting, error }) {
  const [topics, setTopics] = useState([]);
  const [capabilities, setCapabilities] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [topicId, setTopicId] = useState('');
  const [customTopic, setCustomTopic] = useState('');
  const [useCustom, setUseCustom] = useState(false);
  const [difficulty, setDifficulty] = useState('intermediate');
  const [duration, setDuration] = useState(10);

  useEffect(() => {
    let cancelled = false;
    getTopics()
      .then((data) => {
        if (cancelled) return;
        setTopics(data.topics);
        setCapabilities(data.capabilities);
        setTopicId(data.topics[0]?.id ?? '');
      })
      .catch((err) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = topics.find((t) => t.id === topicId);
  const mic = MIC_TEXT[micStatus] ?? MIC_TEXT.unknown;
  const MicIcon = mic.icon;
  const canStart = !isStarting && !loadError && (useCustom ? customTopic.trim().length >= 8 : Boolean(selected));

  const handleStart = () => {
    onStart({
      topicId: useCustom ? null : topicId,
      customTopic: useCustom ? customTopic.trim() : null,
      difficulty,
      durationMinutes: duration,
    });
  };

  return (
    <div className={styles.setup}>
      <section className={styles.main}>
        <p className={styles.eyebrow}>AI Group Discussion</p>
        <h1 className={styles.title}>Practise holding your ground at the table</h1>
        <p className={styles.lead}>
          Three AI participants discuss a topic with you while an AI moderator keeps time and turns. Speak whenever
          you want — they listen and respond to your points.
        </p>

        <div className={styles.block}>
          <div className={styles.blockHeader}>
            <h2>Topic</h2>
            <button type="button" className={styles.linkButton} onClick={() => setUseCustom((v) => !v)}>
              {useCustom ? 'Choose from the list' : 'Use my own topic'}
            </button>
          </div>
          {loadError && (
            <p className={styles.error} role="alert">
              <TriangleAlert size={16} aria-hidden="true" /> {loadError}
            </p>
          )}
          {useCustom ? (
            <label className={styles.customField}>
              <span className="sr-only">Your topic</span>
              <input
                value={customTopic}
                maxLength={160}
                placeholder="e.g. Should coding be taught in primary school?"
                onChange={(event) => setCustomTopic(event.target.value)}
              />
            </label>
          ) : (
            <div className={styles.topics} role="radiogroup" aria-label="Discussion topic">
              {topics.map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  role="radio"
                  aria-checked={topic.id === topicId}
                  className={`${styles.topic} ${topic.id === topicId ? styles.topicActive : ''}`}
                  onClick={() => setTopicId(topic.id)}
                >
                  <span className={styles.topicCategory}>{topic.category}</span>
                  <span className={styles.topicTitle}>{topic.title}</span>
                </button>
              ))}
            </div>
          )}
          {selected && !useCustom && <p className={styles.context}>{selected.context}</p>}
        </div>

        <div className={styles.row}>
          <div className={styles.block}>
            <h2>Difficulty</h2>
            <SegmentedControl options={DIFFICULTIES} value={difficulty} onChange={setDifficulty} label="Difficulty" />
          </div>
          <div className={styles.block}>
            <h2>Duration</h2>
            <SegmentedControl options={DURATIONS} value={duration} onChange={setDuration} label="Duration" />
          </div>
        </div>
      </section>

      <aside className={styles.side}>
        <div className={styles.panel}>
          <h2>At the table</h2>
          <ul className={styles.people}>
            {AGENT_IDS.map((id) => (
              <li key={id}>
                <img src={AGENTS[id].image} alt="" className={styles.avatar} />
                <div>
                  <strong>{AGENTS[id].name}</strong> <span>{AGENTS[id].role}</span>
                  <p>{AGENTS[id].description}</p>
                </div>
              </li>
            ))}
            <li>
              <span className={styles.modBadge}>MOD</span>
              <div>
                <strong>{MODERATOR.name}</strong> <span>{MODERATOR.role}</span>
                <p>{MODERATOR.description}</p>
              </div>
            </li>
          </ul>
        </div>

        <div className={styles.panel}>
          <h2>How it works</h2>
          <ol className={styles.steps}>
            <li>MOD introduces the topic and the timer starts.</li>
            <li>Turn your microphone on to speak — the current speaker yields the floor.</li>
            <li>Turn it off (or pause for a few seconds) when you finish; Whisper transcribes your point.</li>
            <li>Press Esc to leave full screen — the discussion keeps running.</li>
          </ol>
        </div>

        <div className={`${styles.mic} ${styles[mic.tone]}`}>
          <MicIcon size={18} aria-hidden="true" />
          <span>{mic.text}</span>
          {micStatus !== 'granted' && micStatus !== 'unavailable' && (
            <Button size="sm" variant="secondary" onClick={onRequestMic}>
              Test microphone
            </Button>
          )}
        </div>

        {capabilityNotes(capabilities).map((note) => (
          <p key={note} className={styles.note}>
            <Sparkles size={14} aria-hidden="true" /> {note}
          </p>
        ))}
        {error && (
          <p className={styles.error} role="alert">
            <TriangleAlert size={16} aria-hidden="true" /> {error}
          </p>
        )}

        <Button size="lg" icon={Play} fullWidth onClick={handleStart} disabled={!canStart} isLoading={isStarting}>
          Start Group Discussion
        </Button>
      </aside>
    </div>
  );
}
