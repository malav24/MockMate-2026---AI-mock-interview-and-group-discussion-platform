import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, ArrowRight } from 'lucide-react';
import PageHeader from '@/components/common/PageHeader';
import PageTransition from '@/components/common/PageTransition';
import Button from '@/components/common/Button';
import EmptyState from '@/components/common/EmptyState';
import StatusBadge from '@/components/common/StatusBadge';
import SegmentedControl from '@/components/common/SegmentedControl';
import { Skeleton } from '@/components/common/Loader';
import QuizAnalyticsPanel from '@/features/quiz/QuizAnalyticsPanel';
import { MODE_ICONS } from '@/features/practice/modeIcons';
import { getSessionHistory } from '@/services/analyticsService';
import { PRACTICE_MODES, getModeById } from '@/data/practiceModes';
import { getDomainById } from '@/data/domains';
import { formatDate, formatDuration } from '@/utils/formatters';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import styles from './HistoryPage.module.css';

/**
 * Practice history: every session with date, mode, domain, duration,
 * score and status, plus a link to its report. A simple mode filter is
 * the only control — no extra tabs or charts.
 */
export default function HistoryPage() {
  useDocumentTitle('History');
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [modeFilter, setModeFilter] = useState('all');

  useEffect(() => {
    let isCurrent = true;
    getSessionHistory().then((items) => {
      if (!isCurrent) return;
      setHistory(items);
      setIsLoading(false);
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  const filteredHistory = useMemo(
    () => (modeFilter === 'all' ? history : history.filter((item) => item.mode === modeFilter)),
    [history, modeFilter],
  );

  const filterOptions = [
    { value: 'all', label: `All (${history.length})` },
    ...PRACTICE_MODES.map((mode) => ({
      value: mode.id,
      label: `${mode.shortName} (${history.filter((item) => item.mode === mode.id).length})`,
    })),
  ];

  return (
    <PageTransition>
      <PageHeader
        title="Practice history"
        description="Every session you have completed, with a link to its full report."
        actions={
          modeFilter === 'quiz' ? (
            <Button to="/practice/quiz-setup" iconRight={ArrowRight}>
              New assessment
            </Button>
          ) : (
            <Button to="/practice" iconRight={ArrowRight}>
              New session
            </Button>
          )
        }
      />

      {!isLoading && history.length > 0 && (
        <div className={styles.filterRow}>
          <SegmentedControl label="Filter by practice mode" options={filterOptions} value={modeFilter} onChange={setModeFilter} />
        </div>
      )}

      {isLoading && (
        <div className="stack-md">
          {[1, 2, 3, 4].map((key) => (
            <Skeleton key={key} height={56} />
          ))}
        </div>
      )}

      {!isLoading && modeFilter === 'quiz' && history.some((item) => item.mode === 'quiz') && (
        <section className={styles.quizAnalytics} aria-labelledby="quiz-analytics-title">
          <h2 id="quiz-analytics-title">Quiz analytics</h2>
          <p>Scores below come only from submitted quiz attempts.</p>
          <QuizAnalyticsPanel />
        </section>
      )}

      {!isLoading && filteredHistory.length === 0 && (
        <EmptyState
          icon={History}
          title={history.length === 0 ? 'No practice sessions yet' : 'No sessions in this mode'}
          description="Completed sessions and their scorecards will appear here."
          action={<Button to="/practice">Start practising</Button>}
        />
      )}

      {!isLoading && filteredHistory.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className="sr-only">Practice sessions</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Practice mode</th>
                <th scope="col">Domain</th>
                <th scope="col">Duration</th>
                <th scope="col">Score</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="sr-only">Report</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredHistory.map((item) => {
                const Icon = MODE_ICONS[item.mode];
                return (
                  <tr key={item.id}>
                    <td data-label="Date">{formatDate(item.date)}</td>
                    <td data-label="Mode">
                      <span className={styles.mode}>
                        <Icon size={16} aria-hidden="true" />
                        {getModeById(item.mode).shortName}
                      </span>
                    </td>
                    <td data-label="Domain">{getDomainById(item.domainId).name}</td>
                    <td data-label="Duration">{formatDuration(item.durationSeconds)}</td>
                    <td data-label="Score">
                      <strong className={styles.score}>{item.score}</strong>
                      <span className={styles.outOf}>/100</span>
                    </td>
                    <td data-label="Status">
                      {item.status === 'completed' ? (
                        <StatusBadge tone="success">Completed</StatusBadge>
                      ) : (
                        <StatusBadge tone="warning">Ended early</StatusBadge>
                      )}
                    </td>
                    <td className={styles.actionCell}>
                      <Link to={`/results/${item.id}`} className={styles.reportLink}>
                        View report
                        <span className="sr-only"> for {formatDate(item.date)}</span>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </PageTransition>
  );
}
