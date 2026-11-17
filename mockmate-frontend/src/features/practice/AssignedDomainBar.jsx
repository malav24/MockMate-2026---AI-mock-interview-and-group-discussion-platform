import { GraduationCap, Info } from 'lucide-react';
import { getDomainById } from '@/data/domains';
import styles from './AssignedDomainBar.module.css';

/**
 * Explains the difference between the DOMAIN (what you are assessed on,
 * allocated by the university) and the MODE (how you practise).
 */
export default function AssignedDomainBar({ domainId, programme }) {
  const domain = getDomainById(domainId);

  return (
    <section className={styles.bar} aria-label="Your assigned domain">
      <div className={styles.domain}>
        <span className={styles.icon} aria-hidden="true">
          <GraduationCap size={22} />
        </span>
        <div>
          <span className={styles.label}>Assigned domain</span>
          <strong className={styles.name}>{domain.name}</strong>
          <span className={styles.note}>Allocated by Navrachana University · {programme}</span>
        </div>
      </div>
      <p className={styles.explainer}>
        <Info size={16} aria-hidden="true" />
        <span>
          Your <strong>domain</strong> decides the subject of your questions. The <strong>mode</strong> below
          decides how you practise them.
        </span>
      </p>
    </section>
  );
}
