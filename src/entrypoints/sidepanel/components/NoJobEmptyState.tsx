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
  if (!tabInfo || !/^https?:/i.test(tabInfo.url)) {
    return (
      <EmptyState
        title="Open a job detail page"
        body="Open a job on JobStreet, Glints, LinkedIn, Kalibrr, or Indeed and keep that tab active. The panel reads the job description automatically."
        illustrationSrc="/illustrations/job-search.svg"
        illustrationAlt="Job search illustration"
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
        body="Open a job detail page on a supported board, or capture this page manually. Manual capture lets you paste the job description yourself."
        illustrationSrc="/illustrations/job-search-alt.svg"
        illustrationAlt="Job capture illustration"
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
      illustrationSrc="/illustrations/error.svg"
      illustrationAlt="Page error illustration"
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
