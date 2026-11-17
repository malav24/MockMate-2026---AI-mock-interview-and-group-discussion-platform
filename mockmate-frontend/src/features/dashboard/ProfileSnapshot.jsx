import { Link } from 'react-router-dom';
import { GraduationCap, FileText, ScanFace } from 'lucide-react';
import StatusBadge from '@/components/common/StatusBadge';
import { getDomainById } from '@/data/domains';
import { formatDate } from '@/utils/formatters';
import styles from './ProfileSnapshot.module.css';

/**
 * Assigned domain, resume status and Face ID status at a glance.
 * The domain is shown as "allocated by university" — it is not a practice mode.
 */
export default function ProfileSnapshot({ user, resume }) {
  const domain = getDomainById(user.assignedDomainId);

  return (
    <section className="panel" aria-labelledby="snapshot-heading">
      <h2 id="snapshot-heading" className="sr-only">
        Your setup
      </h2>
      <ul className={styles.list}>
        <li>
          <GraduationCap size={20} className={styles.icon} aria-hidden="true" />
          <div className={styles.text}>
            <span className={styles.label}>Assigned domain</span>
            <strong>{domain.name}</strong>
            <span className={styles.note}>Allocated by the university for {user.programme}</span>
          </div>
        </li>
        <li>
          <FileText size={20} className={styles.icon} aria-hidden="true" />
          <div className={styles.text}>
            <span className={styles.label}>Resume</span>
            {resume ? (
              <>
                <strong className={styles.fileName}>{resume.fileName}</strong>
                <span className={styles.note}>Analysed {formatDate(resume.uploadedAt)}</span>
              </>
            ) : (
              <StatusBadge tone="warning">Not uploaded</StatusBadge>
            )}
          </div>
          <Link to="/resume" className={styles.link}>
            {resume ? 'View' : 'Upload'}
          </Link>
        </li>
        <li>
          <ScanFace size={20} className={styles.icon} aria-hidden="true" />
          <div className={styles.text}>
            <span className={styles.label}>Face ID</span>
            {user.faceRegistered ? (
              <StatusBadge tone="success">Registered</StatusBadge>
            ) : (
              <StatusBadge tone="warning">Pending</StatusBadge>
            )}
          </div>
          {!user.faceRegistered && (
            <Link to="/profile" className={styles.link}>
              Set up
            </Link>
          )}
        </li>
      </ul>
    </section>
  );
}
