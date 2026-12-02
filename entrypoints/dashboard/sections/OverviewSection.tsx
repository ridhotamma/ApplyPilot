import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Badge, Button, Card, EmptyState, IconButton } from '../../../src/ui/components';
import {
  OpenInNewIcon,
  ProfileIcon,
  SettingsIcon,
  WorkIcon,
} from '../../../src/ui/icons';
import { PLATFORM_LABELS } from '../../../src/lib/constants';
import type { Application, Job, Settings } from '../../../src/lib/types';
import { formatDate } from '../../../src/lib/util';

function statusTone(
  status: Application['status'],
): 'neutral' | 'good' | 'warn' | 'bad' {
  if (status === 'applied' || status === 'interview' || status === 'offer') {
    return 'good';
  }
  if (status === 'external') return 'warn';
  if (status === 'failed' || status === 'rejected') return 'bad';
  return 'neutral';
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <Card>
      <Typography
        variant="h1"
        sx={{ fontSize: 40, fontWeight: 500, lineHeight: 1.1 }}
      >
        {value}
      </Typography>
      <Typography
        variant="caption"
        sx={{ fontWeight: 700, color: 'text.secondary' }}
      >
        {label}
      </Typography>
    </Card>
  );
}

export function OverviewSection({
  applications,
  jobs,
  settings,
  appliedToday,
  onNavigate,
  onOpenJob,
}: {
  applications: Application[];
  jobs: Job[];
  settings: Settings | null;
  appliedToday: number;
  onNavigate: (tab: 'profile' | 'jobs' | 'applications' | 'settings') => void;
  onOpenJob: (job: Job) => void;
}) {
  const submitted = applications.filter((app) =>
    ['applied', 'interview', 'offer'].includes(app.status),
  ).length;
  const inPlay = applications.filter((app) =>
    ['applied', 'external', 'interview'].includes(app.status),
  ).length;
  const shortlisted = jobs.filter((job) => job.status === 'shortlisted').length;
  const cap = settings?.dailyCap ?? 15;
  const capProgress = Math.min(100, Math.round((appliedToday / Math.max(1, cap)) * 100));
  const recent = [...applications]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 4);
  const topJobs = [...jobs]
    .filter((job) => job.status !== 'archived')
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 3);

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          lg: 'minmax(0, 2fr) minmax(280px, 1fr)',
        },
        gap: 3,
        alignItems: 'start',
      }}
    >
      <Stack spacing={3}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' },
            gap: 2,
          }}
        >
          <Stat label="Tracked" value={applications.length} />
          <Stat label="Submitted" value={submitted} />
          <Stat label="In play" value={inPlay} />
          <Stat label="Shortlisted" value={shortlisted} />
        </Box>

        <Card
          title="Recent applications"
          actions={
            applications.length > 0 ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onNavigate('applications')}
              >
                View all
              </Button>
            ) : undefined
          }
        >
          {recent.length === 0 ? (
            <EmptyState
              title="No applications yet"
              body="Find a role, tailor your CV, and fill the form when you are ready."
              illustrationSrc="/illustrations/job-search.webp"
              illustrationAlt="Person searching for jobs"
              action={
                <Button variant="primary" onClick={() => onNavigate('jobs')}>
                  Browse jobs
                </Button>
              }
            />
          ) : (
            <Stack divider={<Divider flexItem />}>
              {recent.map((application) => (
                <Stack
                  key={application.id}
                  direction="row"
                  spacing={2}
                  sx={{ py: 1.25, alignItems: 'center' }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                      variant="body2"
                      sx={{ fontWeight: 700 }}
                      noWrap
                    >
                      {application.job.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {application.job.company || 'Unknown company'} ·{' '}
                      {PLATFORM_LABELS[application.job.platform]} ·{' '}
                      {formatDate(application.appliedAt ?? application.createdAt)}
                    </Typography>
                  </Box>
                  <Badge tone={statusTone(application.status)}>
                    {application.status}
                  </Badge>
                </Stack>
              ))}
            </Stack>
          )}
        </Card>

        <Card
          title="Shortlist"
          actions={
            jobs.length > 0 ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onNavigate('jobs')}
              >
                View jobs
              </Button>
            ) : undefined
          }
        >
          {topJobs.length === 0 ? (
            <EmptyState
              title="No jobs saved yet"
              body="Scan a saved search or open a job page to capture it."
              action={
                <Button variant="primary" onClick={() => onNavigate('jobs')}>
                  Add a search
                </Button>
              }
            />
          ) : (
            <Stack divider={<Divider flexItem />}>
              {topJobs.map((job) => (
                <Stack
                  key={job.id}
                  direction="row"
                  spacing={1.5}
                  sx={{ py: 1.25, alignItems: 'center' }}
                >
                  <Badge tone={(job.score ?? 0) >= 70 ? 'good' : 'neutral'}>
                    {job.score ?? 0}
                  </Badge>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                      variant="body2"
                      sx={{ fontWeight: 700 }}
                      noWrap
                    >
                      {job.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {job.company || 'Unknown company'}
                      {job.location ? ` · ${job.location}` : ''}
                    </Typography>
                  </Box>
                  <IconButton
                    label="Open job"
                    onClick={() => onOpenJob(job)}
                  >
                    <OpenInNewIcon fontSize="small" />
                  </IconButton>
                </Stack>
              ))}
            </Stack>
          )}
        </Card>
      </Stack>

      <Stack spacing={3}>
        <Card title="Today">
          <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-end' }}>
            <Typography
              variant="h1"
              sx={{ fontSize: 40, fontWeight: 500, lineHeight: 1 }}
            >
              {appliedToday}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ pb: 0.5 }}>
              of {cap}
            </Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={capProgress}
            sx={{ mt: 1.5 }}
            aria-label={`${appliedToday} of ${cap} applications today`}
          />
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', mt: 1 }}
          >
            Applications sent today
          </Typography>
          <Divider sx={{ my: 2 }} />
          <Typography variant="caption" color="text.secondary">
            Nothing is submitted without you.
          </Typography>
        </Card>

        <Card title="Quick actions">
          <List disablePadding>
            <ListItemButton
              onClick={() => onNavigate('profile')}
              sx={{ borderRadius: 2 }}
            >
              <ListItemIcon sx={{ minWidth: 32, color: 'text.secondary' }}>
                <ProfileIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary="Edit profile"
                slotProps={{ primary: { sx: { fontSize: 14, fontWeight: 600 } } }}
              />
            </ListItemButton>
            <ListItemButton
              onClick={() => onNavigate('jobs')}
              sx={{ borderRadius: 2 }}
            >
              <ListItemIcon sx={{ minWidth: 32, color: 'text.secondary' }}>
                <WorkIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary="Browse jobs"
                slotProps={{ primary: { sx: { fontSize: 14, fontWeight: 600 } } }}
              />
            </ListItemButton>
            <ListItemButton
              onClick={() => onNavigate('settings')}
              sx={{ borderRadius: 2 }}
            >
              <ListItemIcon sx={{ minWidth: 32, color: 'text.secondary' }}>
                <SettingsIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary="Model settings"
                slotProps={{ primary: { sx: { fontSize: 14, fontWeight: 600 } } }}
              />
            </ListItemButton>
          </List>
        </Card>
      </Stack>
    </Box>
  );
}
