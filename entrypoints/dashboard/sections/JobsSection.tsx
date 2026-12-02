import { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import MuiCard from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  Alert,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  Field,
  Input,
  Select,
  Spinner,
} from '../../../src/ui/components';
import {
  AddIcon,
  DeleteIcon,
  OpenInNewIcon,
  SearchIcon,
} from '../../../src/ui/icons';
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
        subtitle="Scan results in a background tab. Scoring stays local."
        actions={
          searches.length > 0 ? (
            <Button
              size="sm"
              variant="primary"
              startIcon={<SearchIcon />}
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
          <Button
            variant="primary"
            size="sm"
            startIcon={<AddIcon />}
            onClick={() => void addSearch()}
            disabled={scanning}
          >
            Add search
          </Button>
          <Typography variant="caption" color="text.secondary">
            Use the results page, not a single job page.
          </Typography>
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
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {search.label}
                      </Typography>
                      <Badge tone="neutral">
                        {PLATFORM_LABELS[search.platform]}
                      </Badge>
                      {search.lastScanAt && (
                        <Typography variant="caption" color="text.secondary">
                          last scan {formatDate(search.lastScanAt)}
                        </Typography>
                      )}
                    </div>
                    <div className="search-url">{search.url}</div>
                    {update && (
                      <div className="tiny muted mt-2">
                        {running && <Spinner label={update.message} />}
                        {!running && update.phase === 'done' && update.message}
                        {!running && update.phase === 'error' && (
                          <Typography
                            variant="caption"
                            sx={{ color: 'error.main' }}
                          >
                            {update.message}
                          </Typography>
                        )}
                      </div>
                    )}
                    {!update && search.lastError && (
                      <div className="tiny" style={{ color: 'var(--critical)' }}>
                        {search.lastError}
                      </div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    startIcon={<SearchIcon />}
                    onClick={() => onScan(search)}
                    disabled={scanning}
                  >
                    Scan
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    startIcon={<DeleteIcon />}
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
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Add a search URL above, then scan to build a scored shortlist.
          </Typography>
        )}
      </Card>

      <Card
        title={`Shortlist (${visibleJobs.length})`}
        subtitle="Open a role, then click the ApplyPilot icon to tailor."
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
              style={{ width: 140 }}
            >
              <MenuItem value="0">Any score</MenuItem>
              <MenuItem value="50">50+</MenuItem>
              <MenuItem value="65">65+</MenuItem>
              <MenuItem value="75">75+</MenuItem>
            </Select>
            <Select
              className="select"
              value={platform}
              onChange={(event) =>
                setPlatform(event.target.value as 'all' | Platform)
              }
              style={{ width: 160 }}
            >
              <MenuItem value="all">All platforms</MenuItem>
              <MenuItem value="jobstreet">JobStreet</MenuItem>
              <MenuItem value="glints">Glints</MenuItem>
              <MenuItem value="linkedin">LinkedIn</MenuItem>
              <MenuItem value="kalibrr">Kalibrr</MenuItem>
              <MenuItem value="indeed">Indeed</MenuItem>
            </Select>
          </div>
        }
      >
        {visibleJobs.length === 0 ? (
          <EmptyState
            title="No jobs yet"
            body="Add a search and scan it, or open a job page and capture it from the side panel."
            illustrationSrc="/illustrations/job-search-alt.webp"
            illustrationAlt="Person searching through job listings"
            action={
              <Button
                variant="primary"
                startIcon={<SearchIcon />}
                onClick={() => onScan()}
                disabled={scanning || searches.length === 0}
              >
                Scan saved searches
              </Button>
            }
          />
        ) : (
          <div className="jobs-grid">
            {visibleJobs.map((job) => (
              <MuiCard
                key={job.id}
                variant="outlined"
                sx={{ display: 'flex', flexDirection: 'column' }}
              >
                <CardContent
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1.25,
                    flex: 1,
                    '&:last-child': { pb: 2 },
                  }}
                >
                  <Stack
                    direction="row"
                    sx={{
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Badge tone="neutral">
                      {PLATFORM_LABELS[job.platform]}
                    </Badge>
                    <Badge
                      tone={(job.score ?? 0) >= 70 ? 'good' : 'neutral'}
                    >
                      {job.score ?? 0}/100
                    </Badge>
                  </Stack>

                  <Box>
                    <Typography
                      variant="h3"
                      sx={{ fontSize: 18, fontWeight: 700 }}
                    >
                      {job.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {job.company || 'Company not detected'}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: 'block', mt: 0.5 }}
                    >
                      {[job.location, job.salary, job.postedAt]
                        .filter(Boolean)
                        .join(' · ') || 'No location details'}
                    </Typography>
                  </Box>

                  {job.snippet && (
                    <Typography variant="body2" color="text.secondary">
                      {truncate(job.snippet, 150)}
                    </Typography>
                  )}

                  {(job.matchedSkills?.length ?? 0) > 0 && (
                    <Stack
                      direction="row"
                      spacing={0.75}
                      useFlexGap
                      sx={{ flexWrap: 'wrap' }}
                    >
                      {job.matchedSkills?.slice(0, 5).map((skill) => (
                        <Chip key={skill} tone="match">
                          {skill}
                        </Chip>
                      ))}
                    </Stack>
                  )}

                  <Stack
                    direction="row"
                    spacing={0.75}
                    useFlexGap
                    sx={{ mt: 'auto', pt: 0.75, flexWrap: 'wrap' }}
                  >
                    <Button
                      size="sm"
                      variant="primary"
                      startIcon={<OpenInNewIcon />}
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
                          job.status === 'shortlisted'
                            ? 'discovered'
                            : 'shortlisted',
                        )
                      }
                    >
                      {job.status === 'shortlisted' ? 'Saved' : 'Save'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onSetJobStatus(job.id, 'archived')}
                    >
                      Archive
                    </Button>
                  </Stack>
                </CardContent>
              </MuiCard>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
