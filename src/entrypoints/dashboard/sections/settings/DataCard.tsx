import { useState } from 'react';
import Typography from '@mui/material/Typography';
import { Button, Card, FileButton } from '~/ui/components';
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
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <Card
      title="Data"
      subtitle="No server. Everything stays in this Chrome profile."
    >
      <div className="stack">
        <Typography variant="body2" color="text.secondary">
          Export includes your profile, settings, jobs, CV versions, and history.
          The API key is never included. Delete removes everything.
        </Typography>
        <div className="row">
          <Button size="sm" startIcon={<DownloadIcon />} onClick={onExport}>
            Export all data
          </Button>
          <FileButton
            accept="application/json"
            onFile={onImport}
            variant="default"
            startIcon={<UploadFileIcon />}
          >
            Import data
          </FileButton>
          {!confirmDelete ? (
            <Button
              size="sm"
              variant="danger"
              startIcon={<DeleteIcon />}
              onClick={() => setConfirmDelete(true)}
            >
              Delete all local data
            </Button>
          ) : (
            <>
              <Button
                size="sm"
                variant="danger"
                startIcon={<DeleteIcon />}
                onClick={() => {
                  setConfirmDelete(false);
                  onDeleteAll();
                }}
              >
                Yes, delete everything
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </Button>
            </>
          )}
        </div>
        <Typography variant="caption" color="text.secondary">
          Your CV and job descriptions are sent to the model provider only when you
          generate documents. Use a provider whose API terms do not train on your
          data.
        </Typography>
      </div>
    </Card>
  );
}
