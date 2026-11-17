import { Link } from 'react-router-dom';
import { GraduationCap, FileText, ScanFace, ShieldCheck } from 'lucide-react';
import Button from '@/components/common/Button';
import StatusBadge from '@/components/common/StatusBadge';
import { getDomainById } from '@/data/domains';
import { formatDate } from '@/utils/formatters';
import styles from './ProfileStatusPanel.module.css';

/** Assigned domain, resume status and Face ID status on the profile page. */
export default function ProfileStatusPanel({ user, resume, onRegisterFace }) {
  const domain = getDomainById(user.assignedDomainId);

  return (
    <section className="panel" aria-label="Account status">
      <div className={styles.block}>
        <h3 className={styles.heading}>
          <GraduationCap size={18} aria-hidden="true" /> Assigned domain
        </h3>
        <p className={styles.value}>{domain.name}</p>
        <p className={styles.note}>
          Allocated by the university for {user.programme}. Contact your placement cell to change it.
        </p>
      </div>

      <div className={styles.block}>
        <h3 className={styles.heading}>
          <FileText size={18} aria-hidden="true" /> Resume
        </h3>
        {resume ? (
          <>
            <p className={styles.value}>{resume.fileName}</p>
            <p className={styles.note}>Analysed on {formatDate(resume.uploadedAt)}</p>
          </>
        ) : (
          <StatusBadge tone="warning">Not uploaded</StatusBadge>
        )}
        <Link to="/resume" className={styles.link}>
          {resume ? 'Manage resume' : 'Upload resume'}
        </Link>
      </div>

      <div className={styles.block}>
        <h3 className={styles.heading}>
          <ScanFace size={18} aria-hidden="true" /> Face ID
        </h3>
        {user.faceRegistered ? (
          <StatusBadge tone="success">Registered</StatusBadge>
        ) : (
          <StatusBadge tone="warning">Not registered</StatusBadge>
        )}
        <p className={styles.note}>
          <ShieldCheck size={14} aria-hidden="true" /> No face images are stored.
        </p>
        <Button size="sm" variant={user.faceRegistered ? 'secondary' : 'primary'} onClick={onRegisterFace}>
          {user.faceRegistered ? 'Update face registration' : 'Register face'}
        </Button>
      </div>
    </section>
  );
}
