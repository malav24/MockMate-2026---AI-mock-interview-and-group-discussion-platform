import PageTransition from '@/components/common/PageTransition';
import DashboardContent from '@/features/dashboard/DashboardContent';
import { useDashboardData } from '@/features/dashboard/useDashboardData';
import { useDocumentTitle } from '@/hooks/useEnvironment';

/**
 * Student dashboard page (/dashboard).
 *
 * Rendered inside DashboardLayout, which provides the floating navbar, the
 * interactive honeycomb background and the 3D laptop entrance. The data comes
 * from useDashboardData and the layout from DashboardContent — the same
 * pair the laptop screen uses, so both always show the same dashboard.
 */
export default function DashboardPage() {
  useDocumentTitle('Dashboard');
  const data = useDashboardData();

  return (
    <PageTransition>
      <DashboardContent data={data} />
    </PageTransition>
  );
}
