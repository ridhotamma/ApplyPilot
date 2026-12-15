import type { ScanUpdate } from '~/lib/scan';
import type { Job, SearchSource } from '~/lib/types';
import { SavedSearchesCard } from '~/entrypoints/dashboard/sections/jobs/SavedSearchesCard';
import { ShortlistCard } from '~/entrypoints/dashboard/sections/jobs/ShortlistCard';

export function JobsSection({
  jobs,
  searches,
  scanning,
  progress,
  onAddSearch,
  onRemoveSearch,
  onScan,
  onOpenJob,
  onSetJobStatus,
}: {
  jobs: Job[];
  searches: SearchSource[];
  scanning: boolean;
  progress: Record<string, ScanUpdate>;
  onAddSearch: (label: string, url: string) => Promise<void>;
  onRemoveSearch: (id: string) => void;
  onScan: (search?: SearchSource) => void;
  onOpenJob: (job: Job) => void;
  onSetJobStatus: (id: string, status: Job['status']) => void;
}) {
  return (
    <div className="stack">
      <SavedSearchesCard
        searches={searches}
        scanning={scanning}
        progress={progress}
        onAddSearch={onAddSearch}
        onRemoveSearch={onRemoveSearch}
        onScan={onScan}
      />
      <ShortlistCard
        jobs={jobs}
        canScan={searches.length > 0}
        scanning={scanning}
        onScan={() => onScan()}
        onOpenJob={onOpenJob}
        onSetJobStatus={onSetJobStatus}
      />
    </div>
  );
}
