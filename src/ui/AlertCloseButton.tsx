import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { CloseIcon } from '~/ui/icons';

export function AlertCloseButton({ onClose }: { onClose: () => void }) {
  return (
    <Tooltip title="Dismiss">
      <IconButton
        aria-label="Dismiss"
        size="small"
        onClick={onClose}
        sx={{ flexShrink: 0 }}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}
