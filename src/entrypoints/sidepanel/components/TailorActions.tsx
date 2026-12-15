import Typography from '@mui/material/Typography';
import type { Application } from '~/lib/types';
import { Button } from '~/ui/components';
import { AutoAwesomeIcon, DownloadIcon, SendIcon } from '~/ui/icons';

export function TailorActions({
  hasCv,
  application,
  busy,
  detecting,
  hasKey,
  capReached,
  onTailor,
  onApply,
  onDownloadCv,
}: {
  hasCv: boolean;
  application: Application | null;
  busy: boolean;
  detecting: boolean;
  hasKey: boolean;
  capReached: boolean;
  onTailor: () => void;
  onApply: () => void;
  onDownloadCv: () => void;
}) {
  return (
    <>
      <div className="sp-actions">
        {!hasCv && (
          <Button
            variant="primary"
            startIcon={<AutoAwesomeIcon />}
            onClick={onTailor}
            disabled={busy || detecting || !hasKey}
          >
            Tailor documents
          </Button>
        )}
        {hasCv && (
          <Button
            variant="buy"
            startIcon={<SendIcon />}
            onClick={onApply}
            disabled={busy || detecting || capReached}
          >
            {application?.status === 'applied' ? 'Fill again' : 'Fill application'}
          </Button>
        )}
        {hasCv && (
          <Button
            variant="ghost"
            onClick={onTailor}
            disabled={busy || detecting || !hasKey}
          >
            Re-tailor
          </Button>
        )}
        {hasCv && (
          <Button
            variant="ghost"
            startIcon={<DownloadIcon />}
            onClick={onDownloadCv}
            disabled={busy}
          >
            Download CV
          </Button>
        )}
      </div>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: 'block', mt: -1, mb: 1.5 }}
      >
        {hasCv
          ? 'Fills the form and attaches your CV. Never submits.'
          : 'Uses only the facts in your profile.'}
      </Typography>
    </>
  );
}
