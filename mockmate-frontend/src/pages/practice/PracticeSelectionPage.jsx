import { useState } from 'react';
import PageHeader from '@/components/common/PageHeader';
import PageTransition from '@/components/common/PageTransition';
import AssignedDomainBar from '@/features/practice/AssignedDomainBar';
import ModeCard from '@/features/practice/ModeCard';
import { PRACTICE_MODES } from '@/data/practiceModes';
import { useAuth } from '@/context/AuthContext';
import { getSavedResume } from '@/services/resumeService';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import styles from './PracticeSelectionPage.module.css';

/**
 * Practice mode selection: the assigned domain on top, then the three modes.
 */
export default function PracticeSelectionPage() {
  useDocumentTitle('Practise');
  const { user } = useAuth();
  const [hasResume] = useState(() => Boolean(getSavedResume()));

  /** Small badge on each card to guide the student. */
  function getBadge(modeId) {
    if (modeId === 'interview') {
      return hasResume ? { label: 'Recommended', tone: 'brand' } : { label: 'Best with a resume', tone: 'neutral' };
    }
    if (modeId === 'quiz') return { label: 'Optional', tone: 'neutral' };
    return null;
  }

  return (
    <PageTransition>
      <PageHeader
        eyebrow="Practice"
        title="Choose how you want to practise"
        description="Every mode ends with a scorecard you can review in your history."
      />
      <AssignedDomainBar domainId={user.assignedDomainId} programme={user.programme} />
      <ul className={styles.grid}>
        {PRACTICE_MODES.map((mode) => (
          <li key={mode.id}>
            <ModeCard mode={mode} badge={getBadge(mode.id)} />
          </li>
        ))}
      </ul>
    </PageTransition>
  );
}
