import type { CvVersion, Profile } from '~/lib/types';
import {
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
  cv,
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
  cv: CvVersion;
  previewMode: boolean;
  dirty: boolean;
  wordCount: number;
  onTogglePreview: () => void;
  onCopy: () => void;
  onOpenPdf: () => void;
  onPatch: (patch: Partial<CvVersion>) => void;
  onSave: () => void;
  onDownload: () => void;
}) {
  const patchCoverLetter = (patch: Partial<CvVersion['coverLetter']>) =>
    onPatch({ coverLetter: { ...cv.coverLetter, ...patch } });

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
          <IconButton label="Copy cover letter" onClick={onCopy}>
            <ContentCopyIcon fontSize="small" />
          </IconButton>
          <IconButton label="Open PDF" onClick={onOpenPdf}>
            <OpenInNewIcon fontSize="small" />
          </IconButton>
        </>
      }
    >
      {previewMode ? (
        <div className="preview-box">
          <LetterPreview profile={profile} version={cv} />
        </div>
      ) : (
        <div className="stack">
          <Field label="Greeting">
            <Input
              value={cv.coverLetter.greeting}
              onChange={(event) =>
                patchCoverLetter({ greeting: event.target.value })
              }
            />
          </Field>
          {cv.coverLetter.paragraphs.map((paragraph, index) => (
            <Field label={`Paragraph ${index + 1}`} key={index}>
              <Textarea
                rows={4}
                className="auto-grow"
                value={paragraph}
                onChange={(event) =>
                  patchCoverLetter({
                    paragraphs: cv.coverLetter.paragraphs.map((item, itemIndex) =>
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
              value={cv.coverLetter.closing}
              onChange={(event) =>
                patchCoverLetter({ closing: event.target.value })
              }
            />
          </Field>
          {dirty && (
            <Button variant="primary" onClick={onSave}>
              Save edits
            </Button>
          )}
          <Button
            variant="ghost"
            startIcon={<DownloadIcon />}
            onClick={onDownload}
          >
            Download PDF
          </Button>
        </div>
      )}
    </Card>
  );
}
