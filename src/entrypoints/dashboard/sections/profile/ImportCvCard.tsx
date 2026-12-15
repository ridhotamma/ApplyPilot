import Typography from '@mui/material/Typography';
import { Card, EmptyState, FileButton, Spinner } from '~/ui/components';
import { UploadFileIcon } from '~/ui/icons';

export function ImportCvCard({
  importing,
  isEmpty,
  onImportPdf,
}: {
  importing: boolean;
  isEmpty: boolean;
  onImportPdf: (file: File) => void;
}) {
  return (
    <Card
      title="Import CV"
      subtitle="PDF, parsed locally and structured by your model."
      actions={
        <FileButton
          accept="application/pdf"
          onFile={onImportPdf}
          variant="ghost"
          startIcon={<UploadFileIcon />}
          disabled={importing}
        >
          {importing ? 'Parsing…' : 'Choose PDF'}
        </FileButton>
      }
    >
      {isEmpty ? (
        <EmptyState
          compact
          title="Start with your CV"
          body="Upload a text-based PDF with Choose PDF. Text is extracted in your browser; review every field before saving."
          illustrationSrc="/illustrations/import-cv.svg"
          illustrationAlt="Hand writing on a document illustration"
        />
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
          Text is extracted in your browser. Review every field before saving.
        </Typography>
      )}
      {importing && (
        <div className="mt-3">
          <Spinner label="Reading PDF…" />
        </div>
      )}
    </Card>
  );
}
