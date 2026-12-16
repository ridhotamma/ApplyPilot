import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { PLATFORM_LABELS } from '~/lib/constants';
import type { Job } from '~/lib/types';
import { ExpandMoreIcon } from '~/ui/icons';

const neutralChipSx = {
  height: 22,
  fontSize: 11,
  fontWeight: 700,
  borderRadius: '100px',
  bgcolor: '#f5f5f7',
  color: '#3f444d',
  '& .MuiChip-label': { px: 1.25 },
} as const;

const goodChipSx = {
  height: 22,
  fontSize: 11,
  fontWeight: 700,
  borderRadius: '100px',
  bgcolor: '#edf8f1',
  color: '#0f7a3d',
  '& .MuiChip-label': { px: 1.25 },
} as const;

export function JobSummary({ job }: { job: Job }) {
  const meta = [job.location, job.salary, job.postedAt]
    .filter(Boolean)
    .join(' · ');

  return (
    <Box
      component="section"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 2.25,
        pb: 2.5,
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Chip label={PLATFORM_LABELS[job.platform]} size="small" sx={neutralChipSx} />
        {job.employmentType && (
          <Chip label={job.employmentType} size="small" sx={neutralChipSx} />
        )}
        <Chip
          label={job.language === 'id' ? 'Bahasa Indonesia' : 'English'}
          size="small"
          sx={goodChipSx}
        />
      </Stack>

      <Box>
        <Typography
          variant="h2"
          sx={{ fontSize: 24, fontWeight: 500, lineHeight: 1.3 }}
        >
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
            minHeight: 32,
            '& .MuiAccordionSummary-content': { my: 0.5 },
          }}
        >
          <Typography
            variant="caption"
            sx={{ fontWeight: 700, color: 'text.secondary' }}
          >
            Job description extracted (
            {job.description.length.toLocaleString()} characters)
          </Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ px: 0, pt: 0 }}>
          <Box
            sx={{
              maxHeight: 220,
              overflow: 'auto',
              mt: 1,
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
            {job.description}
          </Box>
        </AccordionDetails>
      </Accordion>
    </Box>
  );
}
