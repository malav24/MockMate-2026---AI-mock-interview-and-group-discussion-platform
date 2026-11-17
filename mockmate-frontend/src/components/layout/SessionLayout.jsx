import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import Logo from '@/components/common/Logo';
import Loader from '@/components/common/Loader';
import styles from './SessionLayout.module.css';

/**
 * Focused, distraction-free layout for live sessions
 * (interview, group discussion, quiz). There is no sidebar; each session
 * page provides its own "Exit" button with a confirmation dialog.
 */
export default function SessionLayout() {
  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <Logo to={null} size="sm" />
        <span className={styles.secure}>
          <ShieldCheck size={16} aria-hidden="true" />
          Proctored practice session
        </span>
      </header>
      <main id="main-content" className={styles.main}>
        <Suspense fallback={<Loader fullPage label="Preparing your session…" />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
