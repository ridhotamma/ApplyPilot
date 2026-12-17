import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { DeleteIcon, DownloadIcon, UploadFileIcon } from '~/ui/icons';

export function DataCard({
  onExport,
  onImport,
  onDeleteAll,
}: {
  onExport: () => void;
  onImport: (file: File) => void;
  onDeleteAll: () => void;
}) {
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <Card>
        <CardHeader
          title="Data"
          subheader="No server. Everything stays in this Chrome profile."
        />
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              Export includes your profile, settings, generated documents, and
              history. The API key is never included. Delete removes everything.
            </Typography>
            <Stack
              direction="row"
              spacing={1.5}
              useFlexGap
              sx={{ flexWrap: 'wrap', alignItems: 'center' }}
            >
              <Button
                size="small"
                variant="contained"
                color="inherit"
                startIcon={<DownloadIcon />}
                onClick={onExport}
              >
                Export all data
              </Button>
              <Button
                size="small"
                variant="contained"
                color="inherit"
                component="label"
                startIcon={<UploadFileIcon />}
              >
                Import data
                <Box
                  component="input"
                  type="file"
                  accept="application/json"
                  sx={{ display: 'none' }}
                  onChange={(event) => {
                    const target = event.target as HTMLInputElement;
                    const file = target.files?.[0];
                    if (file) onImport(file);
                    target.value = '';
                  }}
                />
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="error"
                startIcon={<DeleteIcon />}
                onClick={() => setDeleteOpen(true)}
              >
                Delete all local data
              </Button>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Your CV and job descriptions are sent to the model provider only
              when you generate documents. Use a provider whose API terms do not
              train on your data.
            </Typography>
          </Stack>
        </CardContent>
      </Card>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        maxWidth="xs"
        fullWidth
        aria-labelledby="delete-data-dialog-title"
      >
        <DialogTitle id="delete-data-dialog-title">
          Delete all local data?
        </DialogTitle>
        <DialogContent>
          <DialogContentText
            sx={{ fontSize: 14, lineHeight: 1.6, color: 'text.secondary' }}
          >
            This removes your profile, settings, generated documents, history,
            and API key from this browser. This cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={() => setDeleteOpen(false)}
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="error"
            onClick={() => {
              setDeleteOpen(false);
              onDeleteAll();
            }}
          >
            Delete everything
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
