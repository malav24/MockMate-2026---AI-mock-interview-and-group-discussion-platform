import { Check } from 'lucide-react';
import PageTransition from '@/components/common/PageTransition';
import styles from './AuthShell.module.css';

const HIGHLIGHTS = [
  'Interview questions built from your own resume',
  'AI group discussions with three distinct participants',
  'A transparent 100-point scorecard after every session',
];

/**
 * Two-column frame shared by the Login and Sign-up pages:
 * the form on the left and a calm brand panel on the right.
 */
export default function AuthShell({ title, subtitle, children }) {
  return (
    <PageTransition className={styles.shell}>
      <div className={styles.formSide}>
        <div className={styles.formInner}>
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          {children}
        </div>
      </div>

      <aside className={styles.brandSide} aria-label="About MockMate">
        <div className={styles.brandInner}>
          <p className={styles.quote}>
            “Confidence isn’t something you have before the interview. It’s something you build by
            practising it.”
          </p>
          <ul className={styles.highlights}>
            {HIGHLIGHTS.map((item) => (
              <li key={item}>
                <span aria-hidden="true">
                  <Check size={14} />
                </span>
                {item}
              </li>
            ))}
          </ul>
          <div className={styles.rings} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
      </aside>
    </PageTransition>
  );
}
