import { Button } from '~/ui/components';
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
    <div className="generate-actions">
      <Button
        variant="primary"
        startIcon={<AutoAwesomeIcon />}
        onClick={onGenerateCv}
        disabled={blocked}
      >
        {busy === 'cv'
          ? 'Generating CV/resume…'
          : hasCv
            ? 'Regenerate CV/Resume'
            : 'Generate CV/Resume'}
      </Button>
      <Button
        variant="buy"
        startIcon={<EmailIcon />}
        onClick={onGenerateCoverLetter}
        disabled={blocked}
      >
        {busy === 'coverLetter'
          ? 'Generating cover letter…'
          : hasCoverLetter
            ? 'Regenerate cover letter'
            : 'Generate cover letter'}
      </Button>
      <p className="generate-note">
        Generate your documents, then download the PDFs or copy the cover letter
        text and upload them manually on the job application page. Nothing is
        filled or submitted automatically.
      </p>
    </div>
  );
}
