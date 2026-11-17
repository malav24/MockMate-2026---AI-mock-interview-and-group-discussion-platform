import { Compass } from 'lucide-react';
import EmptyState from '@/components/common/EmptyState';
import Button from '@/components/common/Button';
import { useDocumentTitle } from '@/hooks/useEnvironment';

/** Shown for any URL that does not match a route. */
export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <div className="container" style={{ padding: '4rem 1.5rem' }}>
      <EmptyState
        icon={Compass}
        title="This page doesn’t exist"
        description="The link may be broken or the page may have moved."
        action={<Button to="/">Back to home</Button>}
      />
    </div>
  );
}
