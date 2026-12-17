import { useState, type ReactNode } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { DeleteIcon, EditIcon } from '~/ui/icons';

export function ItemCard({
  icon,
  title,
  subtitle,
  error,
  editLabel,
  removeLabel,
  removeTitle,
  removeBody,
  onEdit,
  onRemove,
}: {
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  error?: string;
  editLabel: string;
  removeLabel: string;
  removeTitle: string;
  removeBody: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <>
      <Paper
        variant="outlined"
        sx={{
          px: 2.25,
          py: 1.75,
          borderRadius: 2,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          borderColor: error ? 'error.main' : undefined,
        }}
      >
        {icon && (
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
            {icon}
          </Avatar>
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            variant="subtitle2"
            noWrap
            sx={{ fontWeight: 700, lineHeight: 1.4 }}
          >
            {title}
          </Typography>
          {subtitle && (
            <Typography
              variant="caption"
              color="text.secondary"
              noWrap
              sx={{ display: 'block', mt: 0.25, lineHeight: 1.5 }}
            >
              {subtitle}
            </Typography>
          )}
          {error && (
            <Typography
              variant="caption"
              color="error.main"
              sx={{ display: 'block', mt: 0.5, fontWeight: 500, lineHeight: 1.5 }}
            >
              {error}
            </Typography>
          )}
        </Box>
        <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
          <Tooltip title={editLabel}>
            <IconButton
              aria-label={editLabel}
              size="small"
              onClick={onEdit}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title={removeLabel}>
            <IconButton
              aria-label={removeLabel}
              size="small"
              onClick={() => setConfirmOpen(true)}
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </Paper>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        maxWidth="xs"
        fullWidth
        aria-labelledby="delete-item-dialog-title"
      >
        <DialogTitle id="delete-item-dialog-title">{removeTitle}</DialogTitle>
        <DialogContent>
          <DialogContentText
            sx={{ fontSize: 14, lineHeight: 1.6, color: 'text.secondary' }}
          >
            {removeBody}
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={() => setConfirmOpen(false)}
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="error"
            onClick={() => {
              setConfirmOpen(false);
              onRemove();
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
