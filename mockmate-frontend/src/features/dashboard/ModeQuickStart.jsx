import { Link } from 'react-router-dom';
import { ArrowUpRight, Clock } from 'lucide-react';
import ModeIllustration from '@/features/practice/ModeIllustration';
import { PRACTICE_MODES } from '@/data/practiceModes';
import styles from './ModeQuickStart.module.css';

/** Dashboard row with the three practice modes as large, clickable tiles. */
export default function ModeQuickStart() {
  return (
    <section aria-labelledby="modes-heading">
      <div className="panel-title">
        <h2 id="modes-heading" className={styles.heading}>
          Practise
        </h2>
        <Link to="/practice" className={styles.allLink}>
          Compare modes
        </Link>
      </div>
      <ul className={styles.grid}>
        {PRACTICE_MODES.map((mode) => (
          <li key={mode.id}>
            <Link to={mode.startPath} className={styles.tile}>
              <ModeIllustration mode={mode.id} className={styles.illustration} />
              <span className={styles.name}>
                {mode.name}
                <ArrowUpRight size={18} aria-hidden="true" />
              </span>
              <span className={styles.meta}>
                <Clock size={14} aria-hidden="true" />
                {mode.duration}
                {mode.id === 'quiz' && <span className={styles.optional}>Optional</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
