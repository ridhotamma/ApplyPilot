import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { PLATFORM_LABELS } from '~/lib/constants';
import { statusTone } from '~/lib/applications';
import type { Application, Job, ScoreResult } from '~/lib/types';
import { Badge, Chip, Disclosure, ScoreBar } from '~/ui/components';

export function JobSummary({
  job,
  score,
  application,
}: {
  job: Job;
  score: ScoreResult | null;
  application: Application | null;
}) {
  return (
    <Box
      component="section"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.25,
        pb: 2.5,
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Stack direction="row" spacing={1}>
        <Badge tone="neutral">{PLATFORM_LABELS[job.platform]}</Badge>
        {application && (
          <Badge tone={statusTone(application.status)}>{application.status}</Badge>
        )}
      </Stack>

      <Box>
        <Typography variant="h2" sx={{ fontSize: 24, fontWeight: 500, lineHeight: 1.25 }}>
          {job.title}
        </Typography>
        <Typography variant="body2" sx={{ fontWeight: 700, mt: 0.25 }}>
          {job.company || 'Company not detected'}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', mt: 0.5 }}
        >
          {[job.location, job.salary].filter(Boolean).join(' · ') ||
            'Location not listed'}
        </Typography>
      </Box>

      {score && (
        <>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Typography
              variant="caption"
              sx={{
                fontWeight: 700,
                color: 'text.secondary',
                whiteSpace: 'nowrap',
              }}
            >
              Fit score
            </Typography>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <ScoreBar score={score.score} />
            </Box>
          </Stack>

          <Stack
            direction="row"
            spacing={0.75}
            useFlexGap
            sx={{ flexWrap: 'wrap' }}
          >
            {score.matchedSkills.slice(0, 6).map((skill) => (
              <Chip key={skill} tone="match">
                {skill}
              </Chip>
            ))}
            {score.missingSkills.slice(0, 4).map((skill) => (
              <Chip key={skill} tone="miss">
                {skill}
              </Chip>
            ))}
          </Stack>

          <Disclosure title="Why this score">
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
              {score.reasons.map((reason) => (
                <Typography
                  key={reason}
                  component="li"
                  variant="caption"
                  color="text.secondary"
                >
                  {reason}
                </Typography>
              ))}
            </Box>
          </Disclosure>
        </>
      )}
    </Box>
  );
}
