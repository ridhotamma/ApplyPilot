import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  atsInputKey,
  type AtsAssessment,
  type AtsRequirementResult,
  type AtsRequirementStatus,
  type AtsVerdict,
} from '~/lib/ats';
import { evaluateAndAlignCvAts } from '~/lib/ats-pdf';
import { errorMessage } from '~/lib/messages';
import type { CvDocument, Job, Profile } from '~/lib/types';
import { clamp } from '~/lib/util';
import { AtsCheckIcon, ExpandMoreIcon, RefreshIcon } from '~/ui/icons';
import { AlertCloseButton } from '~/ui/AlertCloseButton';

const MAX_VISIBLE_ISSUES = 4;

const chipBaseSx = {
  height: 22,
  fontSize: 11,
  fontWeight: 700,
  borderRadius: '100px',
  '& .MuiChip-label': { px: 1.25 },
} as const;

const toneSx = {
  success: { bgcolor: '#edf8f1', color: '#0f7a3d' },
  warning: { bgcolor: '#fffbeb', color: '#8a5a00' },
  error: { bgcolor: '#fff1ee', color: '#b42318' },
  neutral: { bgcolor: '#f5f5f7', color: '#3f444d' },
} as const;

type ChipTone = keyof typeof toneSx;

const verdictTone: Record<AtsVerdict, ChipTone> = {
  strong: 'success',
  'needs-work': 'warning',
  weak: 'error',
};

const verdictLabel: Record<AtsVerdict, string> = {
  strong: 'Strong',
  'needs-work': 'Needs work',
  weak: 'Weak',
};

const requirementTone: Record<AtsRequirementStatus, ChipTone> = {
  met: 'success',
  partial: 'warning',
  missing: 'error',
  unverifiable: 'neutral',
};

const requirementLabel: Record<AtsRequirementStatus, string> = {
  met: 'Met',
  partial: 'Partial',
  missing: 'Missing',
  unverifiable: 'Verify',
};

function scoreTone(score: number): ChipTone {
  if (score >= 75) return 'success';
  if (score >= 45) return 'warning';
  return 'error';
}

function requirementSummary(requirements: AtsRequirementResult[]): string {
  const counts: Record<AtsRequirementStatus, number> = {
    met: 0,
    partial: 0,
    missing: 0,
    unverifiable: 0,
  };
  for (const requirement of requirements) {
    counts[requirement.status] += 1;
  }
  return (
    [
      counts.met > 0 ? `${counts.met} met` : '',
      counts.partial > 0 ? `${counts.partial} partial` : '',
      counts.missing > 0 ? `${counts.missing} missing` : '',
      counts.unverifiable > 0 ? `${counts.unverifiable} to verify` : '',
    ]
      .filter(Boolean)
      .join(' · ') || 'No requirements detected'
  );
}

function parsedSummary(result: AtsAssessment): string {
  const contact = [
    result.parsed.email ? 'email' : '',
    result.parsed.phone ? 'phone' : '',
  ].filter(Boolean);
  return [
    result.parsed.name || 'Name not detected',
    contact.length > 0 ? `${contact.join(' & ')} parsed` : 'Contact not parsed',
    `${result.parsed.roleCount} ${result.parsed.roleCount === 1 ? 'role' : 'roles'}`,
    `${result.parsed.skillCount} ${result.parsed.skillCount === 1 ? 'skill' : 'skills'}`,
  ].join(' · ');
}

function ScoreTile({
  label,
  score,
  tone,
}: {
  label: string;
  score: number;
  tone: ChipTone;
}) {
  const progressColor =
    tone === 'success' ? 'success' : tone === 'warning' ? 'warning' : 'error';
  return (
    <Box
      sx={{
        minWidth: 0,
        p: 1.75,
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        bgcolor: '#f5f5f7',
      }}
    >
      <Typography
        variant="caption"
        sx={{ display: 'block', fontWeight: 700, color: 'text.secondary' }}
      >
        {label}
      </Typography>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'baseline', mt: 0.5 }}>
        <Typography variant="h2" sx={{ fontSize: 28, fontWeight: 500, lineHeight: 1.1 }}>
          {score}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          / 100
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={clamp(score, 0, 100)}
        color={progressColor}
        sx={
          tone === 'warning'
            ? { mt: 1.25, '& .MuiLinearProgress-bar': { backgroundColor: '#b77900' } }
            : { mt: 1.25 }
        }
      />
    </Box>
  );
}

export function AtsCheckCard({
  profile,
  cv,
  job,
  onCvAutoFill,
}: {
  profile: Profile;
  cv: CvDocument;
  job: Job;
  onCvAutoFill: (cv: CvDocument) => Promise<void>;
}) {
  const [result, setResult] = useState<AtsAssessment | null>(null);
  const [checkedKey, setCheckedKey] = useState<string | null>(null);
  const [autoFilledCount, setAutoFilledCount] = useState(0);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const runRef = useRef(0);
  const checkingRef = useRef(false);
  const inputKey = useMemo(
    () => atsInputKey(profile, cv, job),
    [profile, cv, job],
  );

  useEffect(
    () => () => {
      runRef.current += 1;
      checkingRef.current = false;
    },
    [],
  );

  const runCheck = useCallback(async () => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    const runId = runRef.current + 1;
    runRef.current = runId;
    setChecking(true);
    setError(null);
    setAutoFilledCount(0);

    try {
      const outcome = await evaluateAndAlignCvAts(profile, cv, job);
      if (runRef.current !== runId) return;
      if (outcome.addedKeywords.length > 0) {
        await onCvAutoFill(outcome.cv);
        if (runRef.current !== runId) return;
      }
      setResult(outcome.assessment);
      setCheckedKey(atsInputKey(profile, outcome.cv, job));
      setAutoFilledCount(outcome.addedKeywords.length);
    } catch (caught) {
      if (runRef.current !== runId) return;
      setResult(null);
      setCheckedKey(null);
      setAutoFilledCount(0);
      setError(errorMessage(caught));
    } finally {
      if (runRef.current === runId) {
        checkingRef.current = false;
        setChecking(false);
      }
    }
  }, [cv, job, onCvAutoFill, profile]);

  const stale = Boolean(result && checkedKey !== inputKey);
  const visibleIssues = result?.issues.slice(0, MAX_VISIBLE_ISSUES) ?? [];
  const hiddenIssueCount = result
    ? result.issues.length - visibleIssues.length
    : 0;
  const softMissing = useMemo(
    () => new Set(result?.missingSoftKeywords ?? []),
    [result],
  );
  const hasSoftMissingChip = Boolean(
    result?.missingKeywords.some((keyword) => softMissing.has(keyword)),
  );

  return (
    <Card>
      <CardHeader
        title="ATS Check"
        subheader="Local simulation · auto-fills missing keywords"
        action={
          result && !checking ? (
            <Tooltip title="Run ATS check again">
              <IconButton
                aria-label="Run ATS check again"
                size="small"
                onClick={() => void runCheck()}
              >
                <RefreshIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : undefined
        }
      />
      <CardContent>
        <Stack spacing={2.5}>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ lineHeight: 1.6 }}
          >
            Reads the CV PDF like an ATS and auto-fills missing keywords into
            Skills. Scores are estimates, not hiring odds.
          </Typography>

          {error && (
            <Alert
              severity="error"
              action={<AlertCloseButton onClose={() => setError(null)} />}
            >
              {error}
            </Alert>
          )}

          {checking ? (
            <Stack
              role="status"
              aria-live="polite"
              direction="row"
              spacing={1.25}
              sx={{ alignItems: 'center', py: 0.5 }}
            >
              <CircularProgress size={18} thickness={5} />
              <Typography variant="body2" color="text.secondary">
                Reading the CV PDF like an ATS…
              </Typography>
            </Stack>
          ) : !result ? (
            <Button
              variant="contained"
              color="primary"
              startIcon={<AtsCheckIcon />}
              onClick={() => void runCheck()}
              sx={{ width: '100%', minHeight: 46 }}
            >
              Run ATS check
            </Button>
          ) : (
            <>
              {stale && (
                <Alert
                  severity="warning"
                  action={
                    <Button
                      size="small"
                      variant="outlined"
                      color="inherit"
                      onClick={() => void runCheck()}
                    >
                      Run again
                    </Button>
                  }
                >
                  CV changed. Run again.
                </Alert>
              )}

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns:
                    result.jobMatchScore === null
                      ? '1fr'
                      : 'repeat(2, minmax(0, 1fr))',
                  gap: 1.5,
                }}
              >
                <ScoreTile
                  label="ATS readiness"
                  score={result.readinessScore}
                  tone={scoreTone(result.readinessScore)}
                />
                {result.jobMatchScore !== null && (
                  <ScoreTile
                    label="Job match"
                    score={result.jobMatchScore}
                    tone={scoreTone(result.jobMatchScore)}
                  />
                )}
              </Box>

              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ flexWrap: 'wrap', alignItems: 'center' }}
              >
                <Chip
                  label={verdictLabel[result.verdict]}
                  size="small"
                  sx={{
                    ...chipBaseSx,
                    ...toneSx[verdictTone[result.verdict]],
                  }}
                />
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ lineHeight: 1.5 }}
                >
                  {result.checksPassed}/{result.checksTotal} checks passed ·{' '}
                  {result.wordCount} words
                </Typography>
              </Stack>

              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ lineHeight: 1.55 }}
              >
                ATS parsed: {parsedSummary(result)}
              </Typography>

              {autoFilledCount > 0 && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ lineHeight: 1.55 }}
                >
                  Auto-filled {autoFilledCount}{' '}
                  {autoFilledCount === 1 ? 'keyword' : 'keywords'} in Skills.
                </Typography>
              )}

              {result.parsingWarnings.length > 0 && (
                <Alert
                  severity="warning"
                  action={
                    <AlertCloseButton
                      onClose={() => {
                        setResult((current) =>
                          current
                            ? { ...current, parsingWarnings: [] }
                            : current,
                        );
                      }}
                    />
                  }
                >
                  <AlertTitle>Parsing warning</AlertTitle>
                  {result.parsingWarnings[0]}
                </Alert>
              )}

              {result.requirements.length > 0 && (
                <Accordion
                  disableGutters
                  elevation={0}
                  sx={{
                    backgroundColor: 'transparent',
                    '&:before': { display: 'none' },
                  }}
                >
                  <AccordionSummary
                    expandIcon={<ExpandMoreIcon fontSize="small" />}
                    sx={{
                      px: 0,
                      minHeight: 34,
                      '& .MuiAccordionSummary-content': { my: 0.25 },
                    }}
                  >
                    <Typography
                      variant="caption"
                      sx={{
                        fontWeight: 700,
                        color: 'text.secondary',
                        lineHeight: 1.5,
                      }}
                    >
                      Requirement coverage ·{' '}
                      {requirementSummary(result.requirements)}
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails sx={{ px: 0, pt: 0 }}>
                    <Stack
                      spacing={1.5}
                      sx={{ maxHeight: 300, overflow: 'auto', pr: 0.5 }}
                    >
                      {result.requirements.map((requirement, index) => (
                        <Box key={`${requirement.text}-${index}`}>
                          <Stack
                            direction="row"
                            spacing={1}
                            sx={{ alignItems: 'flex-start' }}
                          >
                            <Chip
                              label={requirementLabel[requirement.status]}
                              size="small"
                              sx={{
                                ...chipBaseSx,
                                ...toneSx[requirementTone[requirement.status]],
                                flexShrink: 0,
                                mt: 0.25,
                              }}
                            />
                            <Typography
                              variant="body2"
                              sx={{
                                minWidth: 0,
                                fontWeight: 600,
                                lineHeight: 1.45,
                              }}
                            >
                              {requirement.text}
                              {requirement.importance === 'preferred' && (
                                <Typography
                                  component="span"
                                  variant="caption"
                                  color="text.secondary"
                                  sx={{ ml: 0.75, fontWeight: 500 }}
                                >
                                  Preferred
                                </Typography>
                              )}
                            </Typography>
                          </Stack>
                          {requirement.detail && (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ display: 'block', mt: 0.5, lineHeight: 1.5 }}
                            >
                              {requirement.detail}
                            </Typography>
                          )}
                          {requirement.evidence.length > 0 && (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{
                                display: 'block',
                                mt: 0.25,
                                lineHeight: 1.5,
                              }}
                            >
                              Evidence: {requirement.evidence[0]}
                            </Typography>
                          )}
                        </Box>
                      ))}
                    </Stack>
                  </AccordionDetails>
                </Accordion>
              )}

              <Box>
                <Typography
                  variant="overline"
                  sx={{
                    display: 'block',
                    fontWeight: 700,
                    color: 'text.secondary',
                    lineHeight: 1.5,
                  }}
                >
                  Missing keywords
                </Typography>
                {result.missingKeywords.length > 0 ? (
                  <Stack
                    direction="row"
                    spacing={0.75}
                    useFlexGap
                    sx={{ flexWrap: 'wrap', mt: 0.75 }}
                  >
                    {result.missingKeywords.map((keyword) => (
                      <Chip
                        key={keyword}
                        label={keyword}
                        size="small"
                        sx={{
                          ...chipBaseSx,
                          ...toneSx[softMissing.has(keyword) ? 'warning' : 'error'],
                        }}
                      />
                    ))}
                  </Stack>
                ) : (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', mt: 0.5, lineHeight: 1.5 }}
                  >
                    No missing job keywords detected.
                  </Typography>
                )}
                {hasSoftMissingChip && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', mt: 0.75, lineHeight: 1.5 }}
                  >
                    Amber chips are soft skills and weigh less in the score.
                  </Typography>
                )}
              </Box>

              <Box>
                <Typography
                  variant="overline"
                  sx={{
                    display: 'block',
                    fontWeight: 700,
                    color: 'text.secondary',
                    lineHeight: 1.5,
                  }}
                >
                  Top fixes
                </Typography>
                {visibleIssues.length > 0 ? (
                  <>
                    <Box component="ol" sx={{ m: 0, mt: 0.75, pl: 2.5 }}>
                      {visibleIssues.map((issue) => (
                        <Box
                          component="li"
                          key={`${issue.category}-${issue.evidence}`}
                          sx={{ mb: 1, '&:last-child': { mb: 0 } }}
                        >
                          <Typography
                            variant="body2"
                            sx={{ fontWeight: 600, lineHeight: 1.5 }}
                          >
                            {issue.fix}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ display: 'block', lineHeight: 1.5 }}
                          >
                            {issue.evidence}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                    {hiddenIssueCount > 0 && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: 'block', mt: 0.75 }}
                      >
                        +{hiddenIssueCount} more checks flagged.
                      </Typography>
                    )}
                  </>
                ) : (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', mt: 0.5, lineHeight: 1.5 }}
                  >
                    No structural or writing checks were flagged.
                  </Typography>
                )}
              </Box>

              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ lineHeight: 1.55 }}
              >
                Local simulation only. An employer&apos;s ATS settings and
                applicant pool decide shortlisting — improve truthful alignment,
                never add skills or experience you do not have.
              </Typography>
            </>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
