import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { CoverLetterDocument, Profile } from '~/lib/types';
import {
  Alert,
  Button,
  Card,
  Field,
  IconButton,
  Input,
  Textarea,
} from '~/ui/components';
import {
  ContentCopyIcon,
  DownloadIcon,
  EditIcon,
  OpenInNewIcon,
  VisibilityIcon,
} from '~/ui/icons';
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
  return (
    <Card
      title="Cover letter"
      subtitle={`${wordCount} words`}
      actions={
        <>
          <IconButton
            label={previewMode ? 'Edit' : 'Preview'}
            onClick={onTogglePreview}
          >
            {previewMode ? (
              <EditIcon fontSize="small" />
            ) : (
              <VisibilityIcon fontSize="small" />
            )}
          </IconButton>
          <IconButton label="Open PDF" onClick={onOpenPdf}>
            <OpenInNewIcon fontSize="small" />
          </IconButton>
        </>
      }
    >
      {letter.warnings.length > 0 && (
        <Alert tone="warn" title="Review notes">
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
        <div className="preview-box">
          <LetterPreview profile={profile} letter={letter} headline={headline} />
        </div>
      ) : (
        <div className="stack">
          <Field label="Greeting">
            <Input
              value={letter.greeting}
              onChange={(event) => onPatch({ greeting: event.target.value })}
            />
          </Field>
          {letter.paragraphs.map((paragraph, index) => (
            <Field label={`Paragraph ${index + 1}`} key={index}>
              <Textarea
                rows={4}
                className="auto-grow"
                value={paragraph}
                onChange={(event) =>
                  onPatch({
                    paragraphs: letter.paragraphs.map((item, itemIndex) =>
                      itemIndex === index ? event.target.value : item,
                    ),
                  })
                }
              />
            </Field>
          ))}
          <Field label="Closing">
            <Textarea
              rows={3}
              className="auto-grow"
              value={letter.closing}
              onChange={(event) => onPatch({ closing: event.target.value })}
            />
          </Field>
          {dirty && (
            <Button variant="primary" onClick={onSave}>
              Save edits
            </Button>
          )}
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              startIcon={<ContentCopyIcon />}
              onClick={onCopy}
            >
              Copy cover letter text
            </Button>
            <Button
              variant="ghost"
              startIcon={<DownloadIcon />}
              onClick={onDownload}
            >
              Download cover letter PDF
            </Button>
          </Stack>
        </div>
      )}
    </Card>
  );
}
