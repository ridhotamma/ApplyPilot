import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { AutoAwesomeIcon, EmailIcon } from '~/ui/icons';

export function GenerateActions({
  hasKey,
  missingCore,
  hasCv,
  hasCoverLetter,
  busyCv,
  busyCoverLetter,
  detecting,
  onGenerateCv,
  onGenerateCoverLetter,
}: {
  hasKey: boolean;
  missingCore: boolean;
  hasCv: boolean;
  hasCoverLetter: boolean;
  busyCv: boolean;
  busyCoverLetter: boolean;
  detecting: boolean;
  onGenerateCv: () => void;
  onGenerateCoverLetter: () => void;
}) {
  const baseBlocked = !hasKey || missingCore || detecting;

  return (
    <Stack spacing={1.5}>
      <Button
        variant="contained"
        color="primary"
        startIcon={
          busyCv ? (
            <CircularProgress size={16} thickness={5} color="inherit" />
          ) : (
            <AutoAwesomeIcon />
          )
        }
        onClick={onGenerateCv}
        disabled={baseBlocked || busyCv}
        sx={{ width: '100%', minHeight: 46 }}
      >
        {busyCv
          ? 'Generating CV/resume…'
          : hasCv
            ? 'Regenerate CV/Resume'
            : 'Generate CV/Resume'}
      </Button>
      <Button
        variant="contained"
        color="secondary"
        startIcon={
          busyCoverLetter ? (
            <CircularProgress size={16} thickness={5} color="inherit" />
          ) : (
            <EmailIcon />
          )
        }
        onClick={onGenerateCoverLetter}
        disabled={baseBlocked || busyCoverLetter}
        sx={{ width: '100%', minHeight: 46 }}
      >
        {busyCoverLetter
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
