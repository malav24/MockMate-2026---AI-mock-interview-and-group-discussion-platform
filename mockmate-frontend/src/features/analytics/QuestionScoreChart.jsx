import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
import styles from './QuestionScoreChart.module.css';

/**
 * Bar chart of the score (out of 10) for each interview question.
 * This is the one place a chart genuinely helps: it shows at a glance which
 * questions pulled the score down. Skipped questions show as 0.
 */
export default function QuestionScoreChart({ questionScores }) {
  return (
    <div className={styles.wrapper}>
      <div className={styles.chart} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={questionScores} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
            <CartesianGrid vertical={false} stroke="#daeaf3" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#5f7a8c' }} />
            <YAxis domain={[0, 10]} ticks={[0, 5, 10]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#5f7a8c' }} />
            <Tooltip
              cursor={{ fill: '#e9f5fd' }}
              formatter={(value) => [`${value} / 10`, 'Score']}
              contentStyle={{ borderRadius: 8, border: '1px solid #daeaf3', fontSize: 12 }}
            />
            <Bar dataKey="score" radius={[4, 4, 0, 0]} maxBarSize={36}>
              {questionScores.map((entry) => (
                <Cell key={entry.label} fill={entry.score >= 7.5 ? '#087f91' : entry.score > 0 ? '#5fb8f0' : '#daeaf3'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* Text alternative for screen readers */}
      <table className="sr-only">
        <caption>Score per question (out of 10)</caption>
        <tbody>
          {questionScores.map((entry) => (
            <tr key={entry.label}>
              <th scope="row">{entry.label}</th>
              <td>{entry.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
