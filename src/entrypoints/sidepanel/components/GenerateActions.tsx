import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { AutoAwesomeIcon, EmailIcon } from '~/ui/icons';

export function GenerateActions({
  hasKey,
  missingCore,
  hasCv,
  hasCoverLetter,
  busy,
  detecting,
  onGenerateCv,
  onGenerateCoverLetter,
}: {
  hasKey: boolean;
  missingCore: boolean;
  hasCv: boolean;
  hasCoverLetter: boolean;
  busy: 'cv' | 'coverLetter' | null;
  detecting: boolean;
  onGenerateCv: () => void;
  onGenerateCoverLetter: () => void;
}) {
  const blocked = !hasKey || missingCore || detecting || busy !== null;

  return (
    <Stack spacing={1.5}>
      <Button
        variant="contained"
        color="primary"
        startIcon={<AutoAwesomeIcon />}
        onClick={onGenerateCv}
        disabled={blocked}
        sx={{ width: '100%', minHeight: 46 }}
      >
        {busy === 'cv'
          ? 'Generating CV/resume…'
          : hasCv
            ? 'Regenerate CV/Resume'
            : 'Generate CV/Resume'}
      </Button>
      <Button
        variant="contained"
        color="secondary"
        startIcon={<EmailIcon />}
        onClick={onGenerateCoverLetter}
        disabled={blocked}
        sx={{ width: '100%', minHeight: 46 }}
      >
        {busy === 'coverLetter'
          ? 'Generating cover letter…'
          : hasCoverLetter
            ? 'Regenerate cover letter'
            : 'Generate cover letter'}
      </Button>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ lineHeight: 1.6 }}
      >
        Generate your documents, then download the PDFs or copy the cover letter
        text and upload them manually on the job application page. Nothing is
        filled or submitted automatically.
      </Typography>
    </Stack>
  );
}
