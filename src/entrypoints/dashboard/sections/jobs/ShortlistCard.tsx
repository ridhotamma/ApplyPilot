import { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import MuiCard from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { PLATFORM_LABELS } from '~/lib/constants';
import type { Job, Platform } from '~/lib/types';
import { truncate } from '~/lib/util';
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  Select,
} from '~/ui/components';
import { OpenInNewIcon, SearchIcon } from '~/ui/icons';

export function ShortlistCard({
  jobs,
  canScan,
  scanning,
  onScan,
  onOpenJob,
  onSetJobStatus,
}: {
  jobs: Job[];
  canScan: boolean;
  scanning: boolean;
  onScan: () => void;
  onOpenJob: (job: Job) => void;
  onSetJobStatus: (id: string, status: Job['status']) => void;
}) {
  const [query, setQuery] = useState('');
  const [minScore, setMinScore] = useState('0');
  const [platform, setPlatform] = useState<'all' | Platform>('all');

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
            {Object.entries(PLATFORM_LABELS)
              .filter(([id]) => id !== 'generic')
              .map(([id, label]) => (
                <MenuItem key={id} value={id}>
                  {label}
                </MenuItem>
              ))}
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
              onClick={onScan}
              disabled={scanning || !canScan}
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
                  sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <Badge tone="neutral">{PLATFORM_LABELS[job.platform]}</Badge>
                  <Badge tone={(job.score ?? 0) >= 70 ? 'good' : 'neutral'}>
                    {job.score ?? 0}/100
                  </Badge>
                </Stack>

                <Box>
                  <Typography variant="h3" sx={{ fontSize: 18, fontWeight: 700 }}>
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
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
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
                        job.status === 'shortlisted' ? 'discovered' : 'shortlisted',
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
  );
}
