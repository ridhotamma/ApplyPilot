import { isSupportedPlatform } from '~/lib/constants';
import type { ActiveTab } from '~/lib/tabs';
import { Button, EmptyState } from '~/ui/components';

export function NoJobEmptyState({
  tabInfo,
  onRetry,
  onManual,
  onOpenDashboard,
}: {
  tabInfo: ActiveTab | null;
  onRetry: () => void;
  onManual: () => void;
  onOpenDashboard: () => void;
}) {
  if (!tabInfo) {
    return (
      <EmptyState
        title="Open a job page"
        body="Choose a role on JobStreet, Glints, LinkedIn, Kalibrr, or Indeed. The panel reads it automatically."
        illustrationSrc="/illustrations/job-search.webp"
        illustrationAlt="Person searching for jobs"
        illustrationMaxWidth={180}
        action={
          <Button variant="primary" onClick={onOpenDashboard}>
            Dashboard
          </Button>
        }
      />
    );
  }

  if (!isSupportedPlatform(tabInfo.url)) {
    return (
      <EmptyState
        title="No job detected"
        body="Open a role on a supported board, or capture this one manually."
        illustrationSrc="/illustrations/job-search.webp"
        illustrationAlt="Person searching for jobs"
        illustrationMaxWidth={180}
        action={
          <>
            <Button variant="primary" onClick={onManual}>
              Capture manually
            </Button>
            <Button variant="ghost" onClick={onOpenDashboard}>
              Dashboard
            </Button>
          </>
        }
      />
    );
  }

  return (
    <EmptyState
      title="Waiting for this page"
      body="Reload the page, then try again."
      action={
        <>
          <Button onClick={onRetry}>Retry</Button>
          <Button variant="ghost" onClick={onManual}>
            Capture manually
          </Button>
        </>
      }
    />
  );
}
