import { LineChart, Line, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Skeleton } from '@/components/common/Loader';
import styles from './PerformanceOverview.module.css';

/**
 * Small performance overview for the dashboard: average score, change since
 * the previous session, and a compact trend line of recent scores.
 * Only completed interview / GD sessions are included.
 */
export default function PerformanceOverview({ history, isLoading }) {
  if (isLoading) {
    return (
      <section className="panel" aria-label="Performance overview">
        <Skeleton height={120} />
      </section>
    );
  }

  const scoredSessions = history
    .filter((item) => item.mode !== 'quiz' && item.status === 'completed')
    .slice(0, 6)
    .reverse(); // oldest → newest for the chart

  const latest = scoredSessions.at(-1)?.score ?? 0;
  const previous = scoredSessions.at(-2)?.score ?? latest;
  const change = latest - previous;
  const average = scoredSessions.length
    ? Math.round(scoredSessions.reduce((sum, item) => sum + item.score, 0) / scoredSessions.length)
    : 0;

  const TrendIcon = change > 0 ? TrendingUp : change < 0 ? TrendingDown : Minus;
  const chartData = scoredSessions.map((item, index) => ({ session: index + 1, score: item.score }));

  return (
    <section className="panel" aria-labelledby="performance-heading">
      <h2 id="performance-heading" className={styles.heading}>
        Performance
      </h2>
      {scoredSessions.length === 0 ? (
        <p className="muted">Complete an interview or group discussion to see your trend.</p>
      ) : (
        <>
          <div className={styles.figures}>
            <div>
              <span className={styles.label}>Latest</span>
              <strong className={styles.big}>{latest}</strong>
              <span className={`${styles.change} ${change < 0 ? styles.down : styles.up}`}>
                <TrendIcon size={14} aria-hidden="true" />
                {change > 0 ? '+' : ''}
                {change} vs previous
              </span>
            </div>
            <div>
              <span className={styles.label}>Average</span>
              <strong className={styles.big}>{average}</strong>
              <span className={styles.change}>last {scoredSessions.length} sessions</span>
            </div>
          </div>
          <div className={styles.chart} aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 6, right: 6, bottom: 6, left: 6 }}>
                <YAxis hide domain={[40, 100]} />
                <Tooltip
                  formatter={(value) => [`${value}/100`, 'Score']}
                  labelFormatter={(label) => `Session ${label}`}
                  contentStyle={{ borderRadius: 8, border: '1px solid #daeaf3', fontSize: 12 }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#087f91"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#087f91' }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="sr-only">
            Recent scores: {scoredSessions.map((item) => item.score).join(', ')}.
          </p>
        </>
      )}
    </section>
  );
}
