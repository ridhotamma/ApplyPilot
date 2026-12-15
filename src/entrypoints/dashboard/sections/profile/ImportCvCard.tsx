import Typography from '@mui/material/Typography';
import { Button, Card, FileButton, Spinner } from '~/ui/components';
import { UploadFileIcon } from '~/ui/icons';

export function ImportCvCard({
  importing,
  isEmpty,
  onImportPdf,
  onLoadSample,
}: {
  importing: boolean;
  isEmpty: boolean;
  onImportPdf: (file: File) => void;
  onLoadSample: () => void;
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
      <div className="split">
        <Typography variant="body2" color="text.secondary">
          Text is extracted in your browser. Review every field before saving.
        </Typography>
        {importing && <Spinner label="Reading PDF…" />}
      </div>
      {isEmpty && (
        <div className="row mt-3">
          <Button variant="ghost" size="sm" onClick={onLoadSample}>
            Load example profile
          </Button>
          <Typography variant="caption" color="text.secondary">
            Clearly fictional data for trying the flow. Replace it before applying.
          </Typography>
        </div>
      )}
    </Card>
  );
}
