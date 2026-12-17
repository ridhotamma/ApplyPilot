import { useMemo, useState, type ReactNode } from 'react';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { PLATFORM_LABELS } from '~/lib/constants';
import { errorMessage } from '~/lib/messages';
import {
  buildCoverLetterPdf,
  buildCvPdf,
  downloadPdf,
  openPdf,
} from '~/lib/pdf';
import type {
  HistoryEvent,
  Profile,
  SavedDocuments,
} from '~/lib/types';
import { AlertCloseButton } from '~/ui/AlertCloseButton';
import {
  BriefcaseIcon,
  DeleteIcon,
  DownloadIcon,
  ExpandMoreIcon,
  OpenInNewIcon,
  SearchIcon,
} from '~/ui/icons';
import { CvPreview, LetterPreview } from '~/ui/previews';

const PAGE_SIZE = 25;

interface JobHistoryGroup {
  key: string;
  job: HistoryEvent;
  capturedAt: number | null;
  cv: { at: number; count: number } | null;
  coverLetter: { at: number; count: number } | null;
  model?: string;
  lastAt: number;
}

function formatHistoryTimestamp(at: number): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return 'Unknown time';
  const currentYear = new Date().getFullYear();
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === currentYear ? {} : { year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
  });
}

function groupHistory(events: HistoryEvent[]): JobHistoryGroup[] {
  const grouped = new Map<string, HistoryEvent[]>();
  for (const entry of events) {
    const key = entry.jobId || entry.url || entry.id;
    const list = grouped.get(key);
    if (list) list.push(entry);
    else grouped.set(key, [entry]);
  }

  const result: JobHistoryGroup[] = [];
  for (const [key, entries] of grouped) {
    const sorted = [...entries].sort((left, right) => right.at - left.at);
    const latest = sorted[0]!;
    const base =
      sorted.find((entry) => entry.type === 'job_captured') ?? latest;
    const job: HistoryEvent = {
      ...latest,
      title: latest.title || base.title,
      company: latest.company || base.company,
      location: latest.location || base.location,
      salary: latest.salary || base.salary,
      employmentType: latest.employmentType || base.employmentType,
      platform: latest.platform || base.platform,
      url: latest.url || base.url,
      language: latest.language || base.language,
    };
    const captures = sorted.filter((entry) => entry.type === 'job_captured');
    const cvs = sorted.filter((entry) => entry.type === 'cv_generated');
    const letters = sorted.filter(
      (entry) => entry.type === 'cover_letter_generated',
    );
    const model = sorted.find(
      (entry) => entry.type !== 'job_captured' && entry.model,
    )?.model;

    result.push({
      key,
      job,
      capturedAt: captures[0]?.at ?? null,
      cv: cvs[0] ? { at: cvs[0].at, count: cvs.length } : null,
      coverLetter: letters[0]
        ? { at: letters[0].at, count: letters.length }
        : null,
      model,
      lastAt: latest.at,
    });
  }

  return result.sort((left, right) => right.lastAt - left.lastAt);
}

function countSuffix(count: number): string {
  return count > 1 ? ` · ×${count}` : '';
}

function SubItem({
  title,
  meta,
  children,
}: {
  title: string;
  meta: string;
  children: ReactNode;
}) {
  return (
    <Accordion
      disableGutters
      elevation={0}
      sx={{
        m: 0,
        overflow: 'hidden',
        border: 1,
        borderColor: 'divider',
        borderRadius: '12px !important',
        bgcolor: 'background.paper',
        '&:before': { display: 'none' },
        '&.Mui-expanded': { margin: 0 },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon fontSize="small" />}
        sx={{
          px: 2,
          minHeight: 0,
          cursor: 'pointer',
          transition: 'background-color 150ms ease',
          '&:hover': { backgroundColor: 'rgba(10, 19, 23, 0.04)' },
          '&.Mui-focusVisible': { backgroundColor: 'rgba(10, 19, 23, 0.06)' },
          '&.Mui-expanded': { minHeight: 0 },
          '& .MuiAccordionSummary-content': { my: 0.75 },
        }}
      >
        <Stack
          direction="row"
          spacing={1.25}
          useFlexGap
          sx={{ alignItems: 'center', flexWrap: 'wrap', minWidth: 0 }}
        >
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {title}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {meta}
          </Typography>
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ px: 2, pb: 2, pt: 0 }}>
        {children}
      </AccordionDetails>
    </Accordion>
  );
}

function DocumentActions({
  downloadLabel,
  onOpen,
  onDownload,
}: {
  downloadLabel: string;
  onOpen: () => void;
  onDownload: () => void;
}) {
  return (
    <Stack
      direction="row"
      spacing={1.25}
      useFlexGap
      sx={{ flexWrap: 'wrap', alignItems: 'center' }}
    >
      <Button
        size="small"
        variant="outlined"
        color="primary"
        startIcon={<OpenInNewIcon />}
        onClick={onOpen}
      >
        Open PDF
      </Button>
      <Button
        size="small"
        variant="contained"
        color="primary"
        startIcon={<DownloadIcon />}
        onClick={onDownload}
      >
        {downloadLabel}
      </Button>
    </Stack>
  );
}

function JobHistoryRow({
  group,
  profile,
  savedDocument,
  onError,
}: {
  group: JobHistoryGroup;
  profile: Profile;
  savedDocument: SavedDocuments | undefined;
  onError: (message: string) => void;
}) {
  const { job } = group;
  const jobMeta = [
    job.company || 'Unknown company',
    job.location,
    job.salary,
  ]
    .filter(Boolean)
    .join(' · ');
  const languageLabel =
    job.language === 'id'
      ? 'Bahasa Indonesia'
      : job.language === 'en'
        ? 'English'
        : '';
  const sourceMeta = [
    PLATFORM_LABELS[job.platform] ?? 'Job board',
    languageLabel,
    group.model,
  ]
    .filter(Boolean)
    .join(' · ');
  const canOpen = /^https?:\/\//i.test(job.url ?? '');
  const description = savedDocument?.job.description?.trim() ?? '';
  const detailItems = [
    { label: 'Company', value: job.company },
    { label: 'Location', value: job.location ?? '' },
    { label: 'Salary', value: job.salary ?? '' },
    { label: 'Employment', value: job.employmentType ?? '' },
    { label: 'Platform', value: PLATFORM_LABELS[job.platform] ?? '' },
    { label: 'Language', value: languageLabel },
  ].filter((item) => item.value);

  const handleOpenCv = () => {
    if (!savedDocument?.cv) return;
    try {
      openPdf(buildCvPdf(profile, savedDocument.cv, savedDocument.job));
    } catch (caught) {
      onError(errorMessage(caught));
    }
  };

  const handleDownloadCv = () => {
    if (!savedDocument?.cv) return;
    try {
      const pdf = buildCvPdf(profile, savedDocument.cv, savedDocument.job);
      downloadPdf(pdf);
    } catch (caught) {
      onError(errorMessage(caught));
    }
  };

  const handleOpenLetter = () => {
    if (!savedDocument?.coverLetter) return;
    try {
      openPdf(
        buildCoverLetterPdf(
          profile,
          savedDocument.coverLetter,
          savedDocument.job,
          savedDocument.cv?.headline,
        ),
      );
    } catch (caught) {
      onError(errorMessage(caught));
    }
  };

  const handleDownloadLetter = () => {
    if (!savedDocument?.coverLetter) return;
    try {
      const pdf = buildCoverLetterPdf(
        profile,
        savedDocument.coverLetter,
        savedDocument.job,
        savedDocument.cv?.headline,
      );
      downloadPdf(pdf);
    } catch (caught) {
      onError(errorMessage(caught));
    }
  };

  return (
    <Accordion
      disableGutters
      elevation={0}
      sx={{
        m: 0,
        overflow: 'hidden',
        border: 1,
        borderColor: 'divider',
        borderRadius: '16px !important',
        bgcolor: 'background.paper',
        '&:before': { display: 'none' },
        '&.Mui-expanded': { margin: 0 },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon fontSize="small" />}
        sx={{
          px: 2.25,
          minHeight: 0,
          cursor: 'pointer',
          transition: 'background-color 150ms ease',
          '&:hover': { backgroundColor: 'rgba(10, 19, 23, 0.04)' },
          '&.Mui-focusVisible': { backgroundColor: 'rgba(10, 19, 23, 0.06)' },
          '&.Mui-expanded': { minHeight: 0 },
          '& .MuiAccordionSummary-content': { my: 1, minWidth: 0 },
        }}
      >
        <Stack
          direction="row"
          spacing={1.5}
          sx={{ alignItems: 'flex-start', flex: 1, minWidth: 0 }}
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
            <BriefcaseIcon fontSize="small" />
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              variant="subtitle2"
              sx={{
                fontWeight: 700,
                lineHeight: 1.45,
                overflowWrap: 'anywhere',
              }}
            >
              {job.title || 'Untitled job'}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: 'block',
                mt: 0.25,
                lineHeight: 1.5,
                overflowWrap: 'anywhere',
              }}
            >
              {jobMeta}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: 'block',
                mt: 0.25,
                lineHeight: 1.5,
                overflowWrap: 'anywhere',
              }}
            >
              {sourceMeta}
            </Typography>
          </Box>
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ px: 2.25, pb: 2.25, pt: 1.5 }}>
        <Stack spacing={1.25} useFlexGap>
          {group.coverLetter && (
            <SubItem
              title="Cover letter"
              meta={`Generated ${formatHistoryTimestamp(group.coverLetter.at)}${countSuffix(group.coverLetter.count)}`}
            >
              {savedDocument?.coverLetter ? (
                <Stack spacing={1.5}>
                  <Box
                    sx={{
                      maxHeight: 460,
                      overflow: 'auto',
                      p: 2,
                      borderRadius: 1.5,
                      bgcolor: '#f5f5f7',
                    }}
                  >
                    <LetterPreview
                      profile={profile}
                      letter={savedDocument.coverLetter}
                      headline={savedDocument.cv?.headline}
                    />
                  </Box>
                  <DocumentActions
                    downloadLabel="Download cover letter PDF"
                    onOpen={handleOpenLetter}
                    onDownload={handleDownloadLetter}
                  />
                </Stack>
              ) : (
                <Typography variant="caption" color="text.secondary">
                  Document not available.
                </Typography>
              )}
            </SubItem>
          )}

          {group.cv && (
            <SubItem
              title="CV / Resume"
              meta={`Generated ${formatHistoryTimestamp(group.cv.at)}${countSuffix(group.cv.count)}`}
            >
              {savedDocument?.cv ? (
                <Stack spacing={1.5}>
                  <Box
                    sx={{
                      maxHeight: 460,
                      overflow: 'auto',
                      p: 2,
                      borderRadius: 1.5,
                      bgcolor: '#f5f5f7',
                    }}
                  >
                    <CvPreview
                      profile={profile}
                      version={savedDocument.cv}
                    />
                  </Box>
                  <DocumentActions
                    downloadLabel="Download CV PDF"
                    onOpen={handleOpenCv}
                    onDownload={handleDownloadCv}
                  />
                </Stack>
              ) : (
                <Typography variant="caption" color="text.secondary">
                  Document not available.
                </Typography>
              )}
            </SubItem>
          )}

          {group.capturedAt !== null && (
            <SubItem
              title="Job capture"
              meta={`Captured ${formatHistoryTimestamp(group.capturedAt)}`}
            >
              <Stack spacing={1.5}>
                {detailItems.length > 0 && (
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                      gap: 1.25,
                      columnGap: 2.5,
                    }}
                  >
                    {detailItems.map((item) => (
                      <Box key={item.label} sx={{ minWidth: 0 }}>
                        <Typography
                          variant="caption"
                          sx={{
                            display: 'block',
                            fontWeight: 700,
                            color: 'text.secondary',
                          }}
                        >
                          {item.label}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{
                            mt: 0.25,
                            lineHeight: 1.5,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {item.value}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                )}

                {description && (
                  <Box
                    sx={{
                      maxHeight: 220,
                      overflow: 'auto',
                      p: 1.75,
                      border: 1,
                      borderColor: 'divider',
                      borderRadius: '14px',
                      bgcolor: '#f5f5f7',
                      color: 'text.secondary',
                      fontSize: '12.5px',
                      lineHeight: 1.65,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {description}
                  </Box>
                )}

                {canOpen && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="primary"
                    startIcon={<OpenInNewIcon />}
                    component="a"
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ alignSelf: 'flex-start' }}
                  >
                    Open job posting
                  </Button>
                )}
              </Stack>
            </SubItem>
          )}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}

export function HistorySection({
  profile,
  documents,
  history,
  onClearHistory,
}: {
  profile: Profile;
  documents: SavedDocuments[];
  history: HistoryEvent[];
  onClearHistory: () => void;
}) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [clearOpen, setClearOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const searchLabelShrunk = searchFocused || query.length > 0;
  const groups = useMemo(() => groupHistory(history), [history]);
  const searchTerms = useMemo(
    () =>
      query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean),
    [query],
  );
  const searchedGroups = useMemo(() => {
    if (searchTerms.length === 0) return groups;
    return groups.filter((group) => {
      const haystack = `${group.job.title} ${group.job.company}`.toLowerCase();
      return searchTerms.every((term) => haystack.includes(term));
    });
  }, [groups, searchTerms]);
  const visible = searchedGroups.slice(0, visibleCount);

  return (
    <>
      <Card>
        <CardHeader
          title="Activity history"
          subheader="Grouped by job · stored locally"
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
            {actionError && (
              <Alert
                severity="error"
                action={
                  <AlertCloseButton onClose={() => setActionError(null)} />
                }
              >
                {actionError}
              </Alert>
            )}

            {groups.length === 0 ? (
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
                <TextField
                  label="Search job or company"
                  value={query}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  slotProps={{
                    inputLabel: {
                      shrink: searchLabelShrunk,
                      sx: searchLabelShrunk
                        ? undefined
                        : {
                            transform: 'translate(38px, 9px) scale(1)',
                            maxWidth: 'calc(100% - 48px)',
                          },
                    },
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon fontSize="small" />
                        </InputAdornment>
                      ),
                    },
                  }}
                />

                {searchedGroups.length === 0 ? (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ py: 2, textAlign: 'center' }}
                  >
                    No matching jobs.
                  </Typography>
                ) : (
                  <>
                    <Stack spacing={1.5} useFlexGap>
                      {visible.map((group) => (
                        <JobHistoryRow
                          key={group.key}
                          group={group}
                          profile={profile}
                          savedDocument={documents.find(
                            (document) => document.jobId === group.job.jobId,
                          )}
                          onError={setActionError}
                        />
                      ))}
                    </Stack>
                    {visible.length < searchedGroups.length && (
                      <Button
                        size="small"
                        variant="outlined"
                        color="primary"
                        onClick={() =>
                          setVisibleCount((count) => count + PAGE_SIZE)
                        }
                        sx={{ alignSelf: 'center' }}
                      >
                        Show more ({searchedGroups.length - visible.length})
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
