import { useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  Field,
  Input,
  ScoreBar,
  Select,
  Spinner,
} from '../../../src/ui/components';
import { PLATFORM_LABELS, platformFromUrl } from '../../../src/lib/constants';
import type { Job, Platform, SearchSource } from '../../../src/lib/types';
import type { ScanUpdate } from '../../../src/lib/scan';
import { formatDate, truncate } from '../../../src/lib/util';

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
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [minScore, setMinScore] = useState('0');
  const [platform, setPlatform] = useState<'all' | Platform>('all');

  const detectedPlatform = url.trim() ? platformFromUrl(url.trim()) : null;

  const addSearch = async () => {
    setError(null);
    const trimmedLabel = label.trim() || 'Search';
    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      setError('Paste a search results URL first.');
      return;
    }
    try {
      const parsed = new URL(trimmedUrl);
      if (!/^https?:$/.test(parsed.protocol)) {
        throw new Error('Only http(s) URLs are supported.');
      }
    } catch {
      setError('That does not look like a valid URL.');
      return;
    }
    await onAddSearch(trimmedLabel, trimmedUrl);
    setLabel('');
    setUrl('');
  };

  const visibleJobs = useMemo(() => {
    const min = Number.parseInt(minScore, 10) || 0;
    const search = query.trim().toLowerCase();
    return jobs
      .filter((job) => job.status !== 'archived')
      .filter((job) => (job.score ?? 0) >= min)
      .filter((job) => platform === 'all' || job.platform === platform)
      .filter((job) => {
        if (!search) return true;
        return `${job.title} ${job.company} ${job.location ?? ''}`
          .toLowerCase()
          .includes(search);
      })
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
      .slice(0, 60);
  }, [jobs, minScore, platform, query]);

  return (
    <div className="stack">
      <Card
        title="Saved searches"
        subtitle="ApplyPilot opens each search in a background tab, reads the job cards, closes the tab, and scores what it finds."
        actions={
          searches.length > 0 ? (
            <Button
              size="sm"
              variant="primary"
              onClick={() => onScan()}
              disabled={scanning}
            >
              {scanning ? 'Scanning…' : 'Scan all'}
            </Button>
          ) : undefined
        }
      >
        <div className="grid-2">
          <Field label="Label">
            <Input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Backend — Jakarta"
            />
          </Field>
          <Field
            label="Search results URL"
            hint={
              detectedPlatform
                ? `Detected: ${
                    detectedPlatform === 'generic'
                      ? 'not a supported board (scan will not auto-inject)'
                      : PLATFORM_LABELS[detectedPlatform]
                  }`
                : 'Open a search on JobStreet, Glints, LinkedIn, Kalibrr, or Indeed and copy the URL.'
            }
          >
            <Input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://id.jobstreet.com/…"
            />
          </Field>
        </div>
        <div className="row mt-2">
          <Button variant="primary" size="sm" onClick={() => void addSearch()} disabled={scanning}>
            Add search
          </Button>
          <span className="tiny muted">
            Use the results page, not a single job page.
          </span>
        </div>

        {error && (
          <div className="mt-3">
            <Alert tone="error">{error}</Alert>
          </div>
        )}

        {searches.length > 0 && (
          <div className="mt-3">
            {searches.map((search) => {
              const update = progress[search.id];
              const running =
                scanning &&
                update &&
                update.phase !== 'done' &&
                update.phase !== 'error';
              return (
                <div className="search-row" key={search.id}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row">
                      <strong className="small">{search.label}</strong>
                      <Badge tone="neutral">
                        {PLATFORM_LABELS[search.platform]}
                      </Badge>
                      {search.lastScanAt && (
                        <span className="tiny muted-2">
                          last scan {formatDate(search.lastScanAt)}
                        </span>
                      )}
                    </div>
                    <div className="search-url">{search.url}</div>
                    {update && (
                      <div className="tiny muted mt-2">
                        {running && <Spinner label={update.message} />}
                        {!running && update.phase === 'done' && update.message}
                        {!running && update.phase === 'error' && (
                          <span style={{ color: 'var(--bad)' }}>{update.message}</span>
                        )}
                      </div>
                    )}
                    {!update && search.lastError && (
                      <div className="tiny" style={{ color: 'var(--bad)' }}>
                        {search.lastError}
                      </div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    onClick={() => onScan(search)}
                    disabled={scanning}
                  >
                    Scan
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onRemoveSearch(search.id)}
                    disabled={scanning}
                  >
                    Remove
                  </Button>
                </div>
              );
            })}
          </div>
        )}

        {searches.length === 0 && (
          <p className="small muted mt-3">
            No saved searches yet. Add one above, then scan to build a scored
            shortlist without opening every job manually.
          </p>
        )}
      </Card>

      <Card
        title={`Shortlist (${visibleJobs.length})`}
        subtitle="Scores are deterministic and local. Open a job, then click the ApplyPilot toolbar icon to tailor."
        actions={
          <div className="row">
            <Input
              className="input-sm"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter title or company"
              style={{ width: 180 }}
            />
            <Select
              className="select"
              value={minScore}
              onChange={(event) => setMinScore(event.target.value)}
              style={{ width: 110 }}
            >
              <option value="0">Any score</option>
              <option value="50">50+</option>
              <option value="65">65+</option>
              <option value="75">75+</option>
            </Select>
            <Select
              className="select"
              value={platform}
              onChange={(event) =>
                setPlatform(event.target.value as 'all' | Platform)
              }
              style={{ width: 130 }}
            >
              <option value="all">All platforms</option>
              <option value="jobstreet">JobStreet</option>
              <option value="glints">Glints</option>
              <option value="linkedin">LinkedIn</option>
              <option value="kalibrr">Kalibrr</option>
              <option value="indeed">Indeed</option>
            </Select>
          </div>
        }
      >
        {visibleJobs.length === 0 ? (
          <EmptyState
            title="No scored jobs yet"
            body="Add a saved search and scan it. Or open a job page and click the ApplyPilot icon; the side panel captures it automatically."
            action={
              <Button
                variant="primary"
                onClick={() => onScan()}
                disabled={scanning || searches.length === 0}
              >
                Scan saved searches
              </Button>
            }
          />
        ) : (
          <div className="dashboard-grid">
            {visibleJobs.map((job) => (
              <div className="job-card" key={job.id}>
                <div className="row-between">
                  <Badge tone="neutral">{PLATFORM_LABELS[job.platform]}</Badge>
                  <Badge tone={(job.score ?? 0) >= 70 ? 'good' : 'neutral'}>
                    {job.score ?? 0}/100
                  </Badge>
                </div>
                <div>
                  <div className="job-card-title">{job.title}</div>
                  <div className="job-card-company">
                    {job.company || 'Company not detected'}
                  </div>
                  <div className="tiny muted-2 mt-2">
                    {[job.location, job.salary, job.postedAt]
                      .filter(Boolean)
                      .join(' · ') || 'No location details'}
                  </div>
                </div>

                <ScoreBar score={job.score ?? 0} />

                {job.snippet && (
                  <p className="tiny muted">{truncate(job.snippet, 150)}</p>
                )}

                {(job.matchedSkills?.length ?? 0) > 0 && (
                  <div className="pill-row">
                    {job.matchedSkills?.slice(0, 5).map((skill) => (
                      <Chip key={skill} tone="match">
                        {skill}
                      </Chip>
                    ))}
                  </div>
                )}

                <div className="job-card-actions">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => onOpenJob(job)}
                  >
                    Open job
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      onSetJobStatus(
                        job.id,
                        job.status === 'shortlisted' ? 'discovered' : 'shortlisted',
                      )
                    }
                  >
                    {job.status === 'shortlisted' ? 'Unshortlist' : 'Shortlist'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onSetJobStatus(job.id, 'archived')}
                  >
                    Archive
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
