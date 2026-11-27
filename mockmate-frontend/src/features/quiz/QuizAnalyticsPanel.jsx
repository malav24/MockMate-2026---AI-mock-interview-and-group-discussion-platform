import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import EmptyState from '@/components/common/EmptyState';
import { Skeleton } from '@/components/common/Loader';
import { getQuizAnalytics } from '@/services/quizService';
import styles from './QuizAnalyticsPanel.module.css';

function shortDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const STATS = [
  { key: 'attempts', label: 'Attempts' },
  { key: 'averageScore', label: 'Average score' },
  { key: 'bestScore', label: 'Best score' },
  { key: 'correctRate', label: 'Fully correct' },
];

/**
 * Quiz analytics built only from persisted, submitted attempts.
 * The data comes from GET /quizzes/analytics, which is student-scoped on the
 * server; nothing is inferred from in-progress drafts or sample results.
 */
export default function QuizAnalyticsPanel({ compact = false }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let isCurrent = true;
    getQuizAnalytics()
      .then((value) => {
        if (isCurrent) setData(value);
      })
      .catch((failure) => {
        if (isCurrent) setError(failure?.message ?? 'Quiz analytics are unavailable right now.');
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  if (error) return <p className={styles.error}>{error}</p>;
  if (!data) return <Skeleton height={compact ? 140 : 260} />;
  if (!data.attempts) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No quiz attempts yet"
        description="Submit an assessment and your scores, topic strengths and evaluation status will appear here."
      />
    );
  }

  const trend = (data.trend ?? []).map((item) => ({ ...item, label: shortDate(item.date) }));
  const categories = (data.byCategory ?? []).map((item) => ({
    ...item,
    shortLabel: item.label?.length > 16 ? `${item.label.slice(0, 14)}…` : item.label,
  }));

  return (
    <div className={styles.panel}>
      <ul className={styles.stats}>
        {STATS.map((stat) => (
          <li key={stat.key}>
            <span>{stat.label}</span>
            <strong>{data[stat.key] ?? 0}{stat.key === 'attempts' ? '' : '%'}</strong>
          </li>
        ))}
      </ul>

      {data.evaluation?.unavailable > 0 || data.evaluation?.partial > 0 ? (
        <p className={styles.note}>
          {data.evaluation.unavailable} attempt(s) had no gradeable questions and {data.evaluation.partial} were
          partially graded. Ungradeable questions are excluded from every score shown here.
        </p>
      ) : null}

      <div className={compact ? styles.chartCompact : styles.charts}>
        {trend.length > 0 && (
          <section aria-label="Quiz score trend">
            <h3>Score trend</h3>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
                <CartesianGrid vertical={false} stroke="#daeaf3" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#5f7a8c' }} />
                <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#5f7a8c' }} />
                <Tooltip formatter={(value) => [`${value}%`, 'Score']} />
                <Line type="monotone" dataKey="score" stroke="#087f91" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </section>
        )}

        {!compact && categories.length > 0 && (
          <section aria-label="Average score by category">
            <h3>By category</h3>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
                <CartesianGrid vertical={false} stroke="#daeaf3" />
                <XAxis dataKey="shortLabel" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#5f7a8c' }} />
                <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#5f7a8c' }} />
                <Tooltip formatter={(value) => [`${value}%`, 'Average score']} />
                <Bar dataKey="averageScore" radius={[4, 4, 0, 0]}>
                  {categories.map((entry) => (
                    <Cell key={entry.key} fill={entry.averageScore >= 60 ? '#16bfae' : '#5fb8f0'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </section>
        )}
      </div>
    </div>
  );
}
