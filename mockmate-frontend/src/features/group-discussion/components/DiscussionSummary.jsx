import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Clock, Mic, MessageSquare, RotateCcw, TrendingUp } from 'lucide-react';
import Button from '@/components/common/Button';
import styles from './DiscussionSummary.module.css';

/**
 * End-of-discussion summary. Every figure is measured from this session:
 * duration and speaking time from the recordings, feedback from MockMate's
 * evaluation (Gemini or the built-in scorer) and Whisper's speech metrics.
 * Nothing is scored when the student did not speak.
 */
function formatDuration(seconds) {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} sec`;
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} sec`;
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className={styles.stat}>
      <Icon size={18} aria-hidden="true" />
      <span className={styles.statValue}>{value}</span>
      <span className={styles.statLabel}>{label}</span>
    </div>
  );
}

function List({ title, items, tone }) {
  if (!items?.length) return null;
  return (
    <section className={`${styles.card} ${tone ? styles[tone] : ''}`}>
      <h2>{title}</h2>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

export default function DiscussionSummary({ summary, topic, onRestart }) {
  const total = summary.scoring?.criteriaScores
    ? Object.values(summary.scoring.criteriaScores).reduce((sum, v) => sum + v, 0)
    : null;
  return (
    <motion.div className={styles.summary} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <header className={styles.header}>
        <CheckCircle2 size={28} aria-hidden="true" className={styles.check} />
        <div>
          <p className={styles.eyebrow}>Discussion complete</p>
          <h1>{topic}</h1>
          <p className={styles.sub}>
            {summary.endedBy === 'timer' ? 'The moderator closed the discussion when time ran out.' : 'You ended the discussion.'}
          </p>
        </div>
      </header>

      <div className={styles.stats}>
        <Stat icon={Clock} label="Discussion duration" value={formatDuration(summary.durationSeconds)} />
        <Stat icon={Mic} label="Your speaking time" value={formatDuration(summary.userSpeakingSeconds)} />
        <Stat icon={MessageSquare} label="Your contributions" value={summary.contributions} />
        <Stat
          icon={TrendingUp}
          label={summary.evaluated ? 'Score (Content · Delivery · Participation)' : 'Score'}
          value={total != null && summary.evaluated ? `${total}/100` : 'Not scored'}
        />
      </div>

      <div className={styles.grid}>
        <List title="Communication" items={summary.communicationFeedback} />
        <List title="Participation" items={summary.participationFeedback} />
        <List title="Strengths" items={summary.strengths} tone="good" />
        <List title="Areas for improvement" items={summary.improvements} tone="improve" />
      </div>

      {summary.evaluated && summary.scoring?.engine === 'heuristic' && (
        <p className={styles.note}>
          Content was evaluated with MockMate’s built-in scorer because Gemini is not configured on the server.
        </p>
      )}

      <div className={styles.actions}>
        <Button variant="secondary" icon={RotateCcw} onClick={onRestart}>
          New discussion
        </Button>
        {summary.resultId && (
          <Button to={`/results/${summary.resultId}`} iconRight={ArrowRight}>
            View full report
          </Button>
        )}
      </div>
    </motion.div>
  );
}
