import { useRouteError } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import EmptyState from '@/components/common/EmptyState';
import Button from '@/components/common/Button';

/**
 * Catches unexpected errors thrown while rendering a route,
 * so one broken page never shows a blank white screen.
 */
export default function RouteErrorPage() {
  const error = useRouteError();
  console.error(error);

  return (
    <div className="container" style={{ padding: '5rem 1.5rem' }}>
      <EmptyState
        icon={AlertTriangle}
        title="Something went wrong"
        description="An unexpected error occurred on this page. Please try again."
        action={
          <div className="row" style={{ justifyContent: 'center' }}>
            <Button onClick={() => window.location.reload()}>Reload page</Button>
            <Button to="/" variant="secondary">
              Go home
            </Button>
          </div>
        }
      />
    </div>
  );
}
