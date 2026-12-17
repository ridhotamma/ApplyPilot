import { useMemo, useState } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { PLATFORM_LABELS } from '~/lib/constants';
import type { HistoryEvent, HistoryEventType } from '~/lib/types';
import {
  BriefcaseIcon,
  DeleteIcon,
  DocumentIcon,
  EmailIcon,
  OpenInNewIcon,
} from '~/ui/icons';

type FilterValue = 'all' | HistoryEventType;

const PAGE_SIZE = 25;

const chipBaseSx = {
  height: 22,
  fontSize: 11,
  fontWeight: 700,
  borderRadius: '100px',
  '& .MuiChip-label': { px: 1.25 },
} as const;

const neutralChipSx = {
  ...chipBaseSx,
  bgcolor: '#f5f5f7',
  color: '#3f444d',
} as const;

const greenChipSx = {
  ...chipBaseSx,
  bgcolor: '#edf8f1',
  color: '#0f7a3d',
} as const;

const blueChipSx = {
  ...chipBaseSx,
  bgcolor: '#f6f9ff',
  color: '#0143b5',
} as const;

const EVENT_LABELS: Record<HistoryEventType, string> = {
  job_captured: 'Job captured',
  cv_generated: 'CV generated',
  cover_letter_generated: 'Cover letter generated',
};

function eventChipSx(type: HistoryEventType) {
  switch (type) {
    case 'job_captured':
      return neutralChipSx;
    case 'cv_generated':
      return greenChipSx;
    case 'cover_letter_generated':
      return blueChipSx;
  }
}

function eventIcon(type: HistoryEventType) {
  switch (type) {
    case 'job_captured':
      return <BriefcaseIcon fontSize="small" />;
    case 'cv_generated':
      return <DocumentIcon fontSize="small" />;
    case 'cover_letter_generated':
      return <EmailIcon fontSize="small" />;
  }
}

function formatHistoryTimestamp(at: number): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return 'Unknown time';
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function HistoryRow({ entry }: { entry: HistoryEvent }) {
  const meta = [
    entry.company || 'Unknown company',
    entry.location,
    entry.salary,
  ]
    .filter(Boolean)
    .join(' · ');
  const languageLabel =
    entry.language === 'id'
      ? 'Bahasa Indonesia'
      : entry.language === 'en'
        ? 'English'
        : '';
  const canOpen = /^https?:\/\//i.test(entry.url ?? '');

  return (
    <Paper
      variant="outlined"
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1.5,
        px: 2.25,
        py: 1.75,
        borderRadius: 2,
      }}
    >
      <Avatar
        variant="rounded"
        aria-hidden="true"
        sx={{
          width: 36,
          height: 36,
          flexShrink: 0,
          bgcolor: '#f5f5f7',
          color: 'text.secondary',
        }}
      >
        {eventIcon(entry.type)}
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ flexWrap: 'wrap', alignItems: 'center', rowGap: 0.75 }}
        >
          <Chip
            label={EVENT_LABELS[entry.type] ?? 'Activity'}
            size="small"
            sx={eventChipSx(entry.type)}
          />
          <Typography variant="caption" color="text.secondary">
            {formatHistoryTimestamp(entry.at)}
          </Typography>
        </Stack>
        <Typography
          variant="subtitle2"
          sx={{
            mt: 0.75,
            fontWeight: 700,
            lineHeight: 1.45,
            overflowWrap: 'anywhere',
          }}
        >
          {entry.title || 'Untitled job'}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', mt: 0.25, lineHeight: 1.5, overflowWrap: 'anywhere' }}
        >
          {meta}
        </Typography>
        <Stack
          direction="row"
          spacing={0.75}
          useFlexGap
          sx={{ flexWrap: 'wrap', alignItems: 'center', mt: 0.75 }}
        >
          <Chip
            label={PLATFORM_LABELS[entry.platform] ?? 'Job board'}
            size="small"
            sx={neutralChipSx}
          />
          {languageLabel && (
            <Chip
              label={languageLabel}
              size="small"
              sx={
                entry.type === 'job_captured'
                  ? greenChipSx
                  : blueChipSx
              }
            />
          )}
          {entry.model && (
            <Typography variant="caption" color="text.secondary">
              {entry.model}
            </Typography>
          )}
        </Stack>
      </Box>
      {canOpen && (
        <Tooltip title="Open job">
          <IconButton
            component="a"
            href={entry.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open job"
            size="small"
            sx={{ flexShrink: 0 }}
          >
            <OpenInNewIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Paper>
  );
}

export function HistorySection({
  history,
  onClearHistory,
}: {
  history: HistoryEvent[];
  onClearHistory: () => void;
}) {
  const [filter, setFilter] = useState<FilterValue>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [clearOpen, setClearOpen] = useState(false);

  const sorted = useMemo(
    () => [...history].sort((left, right) => right.at - left.at),
    [history],
  );
  const counts = useMemo(
    () => ({
      all: sorted.length,
      job_captured: sorted.filter((entry) => entry.type === 'job_captured').length,
      cv_generated: sorted.filter((entry) => entry.type === 'cv_generated').length,
      cover_letter_generated: sorted.filter(
        (entry) => entry.type === 'cover_letter_generated',
      ).length,
    }),
    [sorted],
  );
  const filtered = useMemo(
    () =>
      filter === 'all'
        ? sorted
        : sorted.filter((entry) => entry.type === filter),
    [filter, sorted],
  );
  const visible = filtered.slice(0, visibleCount);

  return (
    <>
      <Card>
        <CardHeader
          title="Activity history"
          subheader="Captured jobs and generated documents. Stored locally in this browser."
          action={
            <Button
              size="small"
              variant="outlined"
              color="error"
              startIcon={<DeleteIcon />}
              onClick={() => setClearOpen(true)}
              disabled={history.length === 0}
            >
              Clear history
            </Button>
          }
        />
        <CardContent>
          <Stack spacing={2.5}>
            {sorted.length === 0 ? (
              <Paper
                variant="outlined"
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 1.5,
                  p: 4,
                  borderRadius: 2.5,
                  borderColor: 'divider',
                  bgcolor: '#fafafa',
                  textAlign: 'center',
                }}
              >
                <Box
                  component="img"
                  src="/illustrations/job-search.svg"
                  alt="History illustration"
                  sx={{
                    display: 'block',
                    width: 120,
                    height: 96,
                    maxWidth: '100%',
                    objectFit: 'contain',
                  }}
                />
                <Typography component="h3" variant="h3" sx={{ fontSize: 18 }}>
                  No history yet
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ maxWidth: 400, fontSize: 13, lineHeight: 1.6 }}
                >
                  Capture a job in the side panel, then generate a CV or cover
                  letter to see it here.
                </Typography>
              </Paper>
            ) : (
              <>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1.5}
                  sx={{
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    justifyContent: 'space-between',
                  }}
                >
                  <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={filter}
                    onChange={(_event, value: FilterValue | null) => {
                      if (!value) return;
                      setFilter(value);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    aria-label="Filter history"
                    sx={{ flexWrap: 'wrap', rowGap: 1 }}
                  >
                    <ToggleButton value="all">
                      All ({counts.all})
                    </ToggleButton>
                    <ToggleButton value="job_captured">
                      Jobs ({counts.job_captured})
                    </ToggleButton>
                    <ToggleButton value="cv_generated">
                      CV ({counts.cv_generated})
                    </ToggleButton>
                    <ToggleButton value="cover_letter_generated">
                      Cover letters ({counts.cover_letter_generated})
                    </ToggleButton>
                  </ToggleButtonGroup>
                  <Typography variant="caption" color="text.secondary">
                    Showing {visible.length} of {filtered.length}
                  </Typography>
                </Stack>

                {filtered.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    No history for this filter.
                  </Typography>
                ) : (
                  <>
                    <Stack spacing={1.5}>
                      {visible.map((entry, index) => (
                        <HistoryRow
                          key={`${entry.id}-${index}`}
                          entry={entry}
                        />
                      ))}
                    </Stack>
                    {visible.length < filtered.length && (
                      <Button
                        size="small"
                        variant="outlined"
                        color="primary"
                        onClick={() =>
                          setVisibleCount((count) => count + PAGE_SIZE)
                        }
                        sx={{ alignSelf: 'center' }}
                      >
                        Show more ({filtered.length - visible.length})
                      </Button>
                    )}
                  </>
                )}
              </>
            )}
          </Stack>
        </CardContent>
      </Card>

      <Dialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        maxWidth="xs"
        fullWidth
        aria-labelledby="clear-history-dialog-title"
      >
        <DialogTitle id="clear-history-dialog-title">
          Clear history?
        </DialogTitle>
        <DialogContent>
          <DialogContentText
            sx={{ fontSize: 14, lineHeight: 1.6, color: 'text.secondary' }}
          >
            This clears local activity history only. Saved CVs and cover letters
            stay.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={() => setClearOpen(false)}
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="error"
            onClick={() => {
              setClearOpen(false);
              onClearHistory();
            }}
          >
            Clear history
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
