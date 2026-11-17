import { Link } from 'react-router-dom';
import { ChevronRight, History } from 'lucide-react';
import StatusBadge from '@/components/common/StatusBadge';
import EmptyState from '@/components/common/EmptyState';
import { Skeleton } from '@/components/common/Loader';
import { getModeById } from '@/data/practiceModes';
import { MODE_ICONS } from '@/features/practice/modeIcons';
import { getDomainById } from '@/data/domains';
import { formatDate, formatDuration } from '@/utils/formatters';
import styles from './RecentActivity.module.css';


/** The latest few practice sessions, each linking to its report. */
export default function RecentActivity({ items, isLoading }) {
  return (
    <section className="panel" aria-labelledby="recent-heading">
      <div className="panel-title">
        <h2 id="recent-heading" className={styles.heading}>
          Recent practice
        </h2>
        <Link to="/history" className={styles.allLink}>
          View all
        </Link>
      </div>

      {isLoading && (
        <div className="stack-md">
          {[1, 2, 3].map((key) => (
            <Skeleton key={key} height={52} />
          ))}
        </div>
      )}

      {!isLoading && items.length === 0 && (
        <EmptyState icon={History} title="No sessions yet" description="Your completed practice sessions will appear here." />
      )}

      {!isLoading && items.length > 0 && (
        <ul className={styles.list}>
          {items.map((item) => {
            const Icon = MODE_ICONS[item.mode];
            return (
              <li key={item.id}>
                <Link to={`/results/${item.id}`} className={styles.row}>
                  <span className={styles.icon} aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <span className={styles.main}>
                    <strong>{getModeById(item.mode).shortName}</strong>
                    <span>
                      {formatDate(item.date)} · {getDomainById(item.domainId).name} · {formatDuration(item.durationSeconds)}
                    </span>
                  </span>
                  {item.status === 'incomplete' && <StatusBadge tone="warning">Partial</StatusBadge>}
                  <span className={styles.score}>
                    {item.score}
                    <small>/100</small>
                  </span>
                  <ChevronRight size={18} className={styles.chevron} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
