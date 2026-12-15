import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { PLATFORM_LABELS } from '~/lib/constants';
import type { Job } from '~/lib/types';
import { Badge, Disclosure } from '~/ui/components';

export function JobSummary({ job }: { job: Job }) {
  const meta = [job.location, job.salary, job.postedAt].filter(Boolean).join(' · ');

  return (
    <Box component="section" className="job-summary">
      <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Badge tone="neutral">{PLATFORM_LABELS[job.platform]}</Badge>
        {job.employmentType && <Badge tone="neutral">{job.employmentType}</Badge>}
        <Badge tone="good">{job.language === 'id' ? 'Bahasa Indonesia' : 'English'}</Badge>
      </Stack>

      <Box>
        <Typography variant="h2" sx={{ fontSize: 24, fontWeight: 500, lineHeight: 1.3 }}>
          {job.title}
        </Typography>
        <Typography variant="body2" sx={{ fontWeight: 700, mt: 0.75 }}>
          {job.company || 'Company not detected'}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', mt: 0.75, lineHeight: 1.5 }}
        >
          {meta || 'Location not listed'}
        </Typography>
      </Box>

      <Disclosure
        title={`Job description extracted (${job.description.length.toLocaleString()} characters)`}
      >
        <div className="job-description-preview">{job.description}</div>
      </Disclosure>
    </Box>
  );
}
