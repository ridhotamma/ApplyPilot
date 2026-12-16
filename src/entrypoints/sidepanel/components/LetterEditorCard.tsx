import { useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { CoverLetterDocument, Profile } from '~/lib/types';
import { validateLetterFields } from '~/lib/validation';
import {
  ContentCopyIcon,
  DownloadIcon,
  EditIcon,
  OpenInNewIcon,
  VisibilityIcon,
} from '~/ui/icons';
import { useFormValidation } from '~/ui/useFormValidation';
import { LetterPreview } from '~/ui/previews';

export function LetterEditorCard({
  profile,
  letter,
  headline,
  previewMode,
  dirty,
  wordCount,
  onTogglePreview,
  onCopy,
  onOpenPdf,
  onPatch,
  onSave,
  onDownload,
}: {
  profile: Profile;
  letter: CoverLetterDocument;
  headline?: string;
  previewMode: boolean;
  dirty: boolean;
  wordCount: number;
  onTogglePreview: () => void;
  onCopy: () => void;
  onOpenPdf: () => void;
  onPatch: (patch: Partial<CoverLetterDocument>) => void;
  onSave: () => void;
  onDownload: () => void;
}) {
  const { visibleErrors, touch, validateAll } = useFormValidation({
    values: letter,
    validate: validateLetterFields,
  });
  const warningKey = letter.warnings.join('|');
  const [dismissedWarningKey, setDismissedWarningKey] = useState<string | null>(
    null,
  );

  const handleSave = () => {
    if (!validateAll()) return;
    onSave();
  };

  return (
    <Card>
      <CardHeader
        title="Cover letter"
        subheader={`${wordCount} words`}
        action={
          <Stack direction="row" spacing={1}>
            <Tooltip title={previewMode ? 'Edit' : 'Preview'}>
              <IconButton
                aria-label={previewMode ? 'Edit' : 'Preview'}
                size="small"
                onClick={onTogglePreview}
              >
                {previewMode ? (
                  <EditIcon fontSize="small" />
                ) : (
                  <VisibilityIcon fontSize="small" />
                )}
              </IconButton>
            </Tooltip>
            <Tooltip title="Open PDF">
              <IconButton
                aria-label="Open PDF"
                size="small"
                onClick={onOpenPdf}
              >
                <OpenInNewIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
        }
      />
      <CardContent>
        <Stack spacing={2.5}>
          {letter.warnings.length > 0 && dismissedWarningKey !== warningKey && (
            <Alert
              severity="warning"
              action={
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  onClick={() => setDismissedWarningKey(warningKey)}
                >
                  Dismiss
                </Button>
              }
            >
              <AlertTitle>Review notes</AlertTitle>
              <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                {letter.warnings.map((warning) => (
                  <Typography key={warning} component="li" variant="caption">
                    {warning}
                  </Typography>
                ))}
              </Box>
            </Alert>
          )}

          {previewMode ? (
            <Box
              sx={{
                maxHeight: 460,
                overflow: 'auto',
                p: 2,
                borderRadius: 1.5,
                bgcolor: '#f5f5f7',
              }}
            >
              <LetterPreview
                profile={profile}
                letter={letter}
                headline={headline}
              />
            </Box>
          ) : (
            <Stack spacing={2.5}>
              <TextField
                label="Greeting"
                required
                error={Boolean(visibleErrors.greeting)}
                helperText={visibleErrors.greeting}
                value={letter.greeting}
                onChange={(event) =>
                  onPatch({ greeting: event.target.value })
                }
                onBlur={() => touch('greeting')}
              />
              {letter.paragraphs.map((paragraph, index) => (
                <TextField
                  key={index}
                  label={`Paragraph ${index + 1}`}
                  required
                  error={Boolean(visibleErrors[`paragraph.${index}`])}
                  helperText={visibleErrors[`paragraph.${index}`]}
                  multiline
                  minRows={4}
                  value={paragraph}
                  onChange={(event) =>
                    onPatch({
                      paragraphs: letter.paragraphs.map((item, itemIndex) =>
                        itemIndex === index ? event.target.value : item,
                      ),
                    })
                  }
                  onBlur={() => touch(`paragraph.${index}`)}
                />
              ))}
              <TextField
                label="Closing"
                required
                error={Boolean(visibleErrors.closing)}
                helperText={visibleErrors.closing}
                multiline
                minRows={3}
                value={letter.closing}
                onChange={(event) => onPatch({ closing: event.target.value })}
                onBlur={() => touch('closing')}
              />
              {dirty && (
                <Button
                  variant="contained"
                  color="primary"
                  onClick={handleSave}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  Save edits
                </Button>
              )}
              <Stack
                direction="row"
                spacing={1.5}
                useFlexGap
                sx={{ flexWrap: 'wrap' }}
              >
                <Button
                  variant="outlined"
                  color="primary"
                  startIcon={<ContentCopyIcon />}
                  onClick={onCopy}
                >
                  Copy cover letter text
                </Button>
                <Button
                  variant="outlined"
                  color="inherit"
                  startIcon={<DownloadIcon />}
                  onClick={onDownload}
                >
                  Download cover letter PDF
                </Button>
              </Stack>
            </Stack>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
