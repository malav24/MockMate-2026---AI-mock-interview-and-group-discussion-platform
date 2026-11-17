import NextStepPanel from './NextStepPanel';
import ModeQuickStart from './ModeQuickStart';
import RecentActivity from './RecentActivity';
import ProfileSnapshot from './ProfileSnapshot';
import PerformanceOverview from '@/features/analytics/PerformanceOverview';
import { getGreeting, getFirstName } from '@/utils/formatters';
import { getDomainById } from '@/data/domains';
import styles from './DashboardContent.module.css';

/**
 * DashboardContent — the student dashboard's content.
 *
 * Rendered in two places, from the same component and the same data:
 *   1. the full dashboard page (DashboardPage.jsx)
 *   2. the screen of the 3D laptop entrance (DashboardScreen.jsx), where
 *      `isPreview` makes it non-interactive (`inert`) until the student
 *      has entered the real dashboard.
 *
 * Layout, top to bottom:
 *   1. Personal welcome
 *   2. "Continue your preparation" — ONE clear next action + remaining tasks
 *   3. The three practice modes
 *   4. Recent practice | performance overview + Face ID / resume / domain status
 */
export default function DashboardContent({ data, isPreview = false }) {
  const { user, resume, history, isLoading, plan } = data;
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className={styles.content} inert={isPreview || undefined}>
      <header className={styles.welcome}>
        <p className={styles.date}>{today}</p>
        <h1 className={styles.title}>
          {getGreeting()}, {getFirstName(user.fullName)}.
        </h1>
        <p className={styles.subtitle}>
          Your {getDomainById(user.assignedDomainId).name} interview practice, all in one place.
        </p>
      </header>

      <NextStepPanel plan={plan} />

      {/* data-section lets the laptop screen scroll straight to this part */}
      <div data-section="practise">
        <ModeQuickStart />
      </div>

      <div className={styles.bottomGrid}>
        <RecentActivity items={history.slice(0, 4)} isLoading={isLoading} />
        <div className={styles.sideColumn}>
          <PerformanceOverview history={history} isLoading={isLoading} />
          <ProfileSnapshot user={user} resume={resume} />
        </div>
      </div>
    </div>
  );
}
