import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { validateProfileLinks, type FieldErrors } from '~/lib/validation';
import { useFormValidation } from '~/ui/useFormValidation';
import { UploadFileIcon } from '~/ui/icons';

export function ImportCvCard({
  importing,
  analyzingLinks,
  hasKey,
  isEmpty,
  onImportPdf,
  onImportLinks,
}: {
  importing: boolean;
  analyzingLinks: boolean;
  hasKey: boolean;
  isEmpty: boolean;
  onImportPdf: (file: File) => void;
  onImportLinks: (links: string) => void;
}) {
  const [links, setLinks] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const busy = importing || analyzingLinks;
  const { visibleErrors, touch, validateAll, reset } = useFormValidation({
    values: links,
    validate: (value): FieldErrors => {
      const error = validateProfileLinks(value);
      return error ? { links: error } : {};
    },
  });

  useEffect(() => {
    if (!dialogOpen) reset();
  }, [dialogOpen, reset]);

  const closeDialog = () => {
    if (!analyzingLinks) setDialogOpen(false);
  };

  const submitLinks = () => {
    if (analyzingLinks) return;
    if (!validateAll()) return;
    setDialogOpen(false);
    onImportLinks(links);
  };

  const disabledReason = !hasKey
    ? 'Add a model key in Settings first'
    : undefined;

  return (
    <>
      <Card>
        <CardHeader
          title="Import profile"
          subheader={
            hasKey
              ? 'Import a PDF CV or autofill from profile links.'
              : 'Add a model key in Settings first to enable PDF and link imports.'
          }
          action={
            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{ justifyContent: 'flex-end', flexWrap: 'wrap', maxWidth: '100%' }}
            >
              <Tooltip title={disabledReason ?? ''}>
                <Box component="span">
                  <Button
                    size="small"
                    variant="contained"
                    color="primary"
                    onClick={() => setDialogOpen(true)}
                    disabled={busy || !hasKey}
                  >
                    Autofill from links
                  </Button>
                </Box>
              </Tooltip>
              <Tooltip title={disabledReason ?? ''}>
                <Box component="span">
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    component="label"
                    startIcon={<UploadFileIcon />}
                    disabled={busy || !hasKey}
                  >
                    {importing ? 'Parsing…' : 'Choose PDF'}
                    <Box
                      component="input"
                      type="file"
                      accept="application/pdf"
                      sx={{ display: 'none' }}
                      onChange={(event) => {
                        const target = event.target as HTMLInputElement;
                        const file = target.files?.[0];
                        if (file) onImportPdf(file);
                        target.value = '';
                      }}
                    />
                  </Button>
                </Box>
              </Tooltip>
            </Stack>
          }
        />
        <CardContent>
          <Stack spacing={2}>
            {isEmpty ? (
              <Paper
                variant="outlined"
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 1.5,
                  p: 4,
                  borderRadius: 2.5,
                  borderColor: 'divider',
                  bgcolor: '#fafafa',
                  textAlign: 'center',
                }}
              >
                <Box
                  component="img"
                  src="/illustrations/import-cv.svg"
                  alt="Hand writing on a document illustration"
                  sx={{
                    display: 'block',
                    width: 120,
                    height: 96,
                    maxWidth: '100%',
                    objectFit: 'contain',
                  }}
                />
                <Typography component="h3" variant="h3" sx={{ fontSize: 18 }}>
                  Start with your profile
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ maxWidth: 400, fontSize: 13, lineHeight: 1.6 }}
                >
                  Autofill from LinkedIn, personal sites, portfolio pages, or
                  Cake.me, or choose a PDF CV. Review the draft — changes save
                  automatically.
                </Typography>
              </Paper>
            ) : (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ lineHeight: 1.6 }}
              >
                Autofill from links or import another PDF. Imported fields stay
                editable and save automatically.
              </Typography>
            )}

            {importing && (
              <Stack
                direction="row"
                spacing={1.25}
                role="status"
                aria-live="polite"
                sx={{ alignItems: 'center', pt: 1 }}
              >
                <CircularProgress size={18} thickness={5} />
                <Typography variant="caption" color="text.secondary">
                  Reading PDF…
                </Typography>
              </Stack>
            )}
            {analyzingLinks && (
              <Stack
                direction="row"
                spacing={1.25}
                role="status"
                aria-live="polite"
                sx={{ alignItems: 'center', pt: 1 }}
              >
                <CircularProgress size={18} thickness={5} />
                <Typography variant="caption" color="text.secondary">
                  Reading links and structuring profile…
                </Typography>
              </Stack>
            )}
          </Stack>
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onClose={closeDialog}
        maxWidth="sm"
        fullWidth
        aria-labelledby="autofill-links-title"
      >
        <DialogTitle id="autofill-links-title">
          Autofill profile from links
        </DialogTitle>
        <DialogContent>
          <DialogContentText
            sx={{ fontSize: 14, lineHeight: 1.6, color: 'text.secondary' }}
          >
            Paste LinkedIn, personal site, portfolio, or Cake.me links. Each
            page opens in a background tab and your model structures the
            details for review.
          </DialogContentText>
          <Box sx={{ mt: 2 }}>
            <TextField
              label="Profile links"
              error={Boolean(visibleErrors.links)}
              helperText={
                visibleErrors.links ??
                'One URL per line. Sign in to sites like LinkedIn first.'
              }
              multiline
              minRows={4}
              value={links}
              onChange={(event) => setLinks(event.target.value)}
              onBlur={() => touch('links')}
              placeholder={
                'https://www.linkedin.com/in/…\nhttps://your-website.com/\nhttps://www.cake.me/resumes/…'
              }
              disabled={analyzingLinks}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={closeDialog}
            disabled={analyzingLinks}
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            color="primary"
            onClick={submitLinks}
            disabled={!links.trim() || analyzingLinks}
          >
            {analyzingLinks ? 'Analyzing…' : 'Autofill profile'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
