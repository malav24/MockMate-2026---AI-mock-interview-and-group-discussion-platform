import StatusBadge from '@/components/common/StatusBadge';
import { getModeById } from '@/data/practiceModes';
import { getDomainById } from '@/data/domains';
import { formatDateTime, formatDuration } from '@/utils/formatters';

/** Labels for the mode-specific detail fields stored on a result. */
const DETAIL_LABELS = {
  difficulty: 'Difficulty',
  questionCount: 'Questions',
  answered: 'Answered',
  attempted: 'Attempted',
  correct: 'Fully correct',
  partial: 'Partially correct',
  basis: 'Question source',
  topic: 'Topic',
  topics: 'Topics',
  categoryLabels: 'Categories',
  evaluationStatus: 'Evaluation',
  notEvaluated: 'Not evaluated',
  generationEngine: 'Question engine',
  turnsTaken: 'Your contributions',
};

function displayValue(value) {
  if (Array.isArray(value)) return value.join(', ') || '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return value ?? '—';
}

/** Key facts about the session, shown next to the score breakdown. */
export default function SessionDetails({ result }) {
  const detailEntries = Object.entries(result.details ?? {}).filter(([key]) => DETAIL_LABELS[key]);

  return (
    <section className="panel" aria-labelledby="session-details-title">
      <h2 id="session-details-title" style={{ fontSize: 'var(--text-lg)', marginBottom: 'var(--space-5)' }}>
        Session details
      </h2>
      <dl className="meta-list">
        <div>
          <dt>Practice mode</dt>
          <dd>{getModeById(result.mode).name}</dd>
        </div>
        <div>
          <dt>Domain</dt>
          <dd>{getDomainById(result.domainId).name}</dd>
        </div>
        <div>
          <dt>Date</dt>
          <dd>{formatDateTime(result.date)}</dd>
        </div>
        <div>
          <dt>Duration</dt>
          <dd>{formatDuration(result.durationSeconds)}</dd>
        </div>
        {detailEntries.map(([key, value]) => (
          <div key={key}>
            <dt>{DETAIL_LABELS[key]}</dt>
            <dd>{displayValue(value)}</dd>
          </div>
        ))}
        <div>
          <dt>Status</dt>
          <dd>
            {result.status === 'completed' ? (
              <StatusBadge tone="success">Completed</StatusBadge>
            ) : (
              <StatusBadge tone="warning">Ended early</StatusBadge>
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
}
