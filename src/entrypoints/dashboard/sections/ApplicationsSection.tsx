import { useMemo, useState } from 'react';
import MenuItem from '@mui/material/MenuItem';
import { APPLICATION_STATUS_OPTIONS } from '~/lib/applications';
import type { Application, ApplicationStatus } from '~/lib/types';
import {
  Button,
  Card,
  EmptyState,
  FileButton,
  Input,
  Select,
} from '~/ui/components';
import { ConfirmDialog } from '~/ui/ConfirmDialog';
import { DownloadIcon, UploadFileIcon } from '~/ui/icons';
import { ApplicationStats } from '~/entrypoints/dashboard/sections/applications/ApplicationStats';
import { ApplicationsTable } from '~/entrypoints/dashboard/sections/applications/ApplicationsTable';

export function ApplicationsSection({
  applications,
  onUpdate,
  onDelete,
  onExport,
  onImport,
}: {
  applications: Application[];
  onUpdate: (id: string, patch: Partial<Application>) => void;
  onDelete: (id: string) => void;
  onExport: () => void;
  onImport: (file: File) => void;
}) {
  const [filter, setFilter] = useState<'all' | ApplicationStatus>('all');
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Application | null>(null);

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();
    return applications
      .filter((application) => filter === 'all' || application.status === filter)
      .filter((application) => {
        if (!search) return true;
        return `${application.job.title} ${application.job.company}`
          .toLowerCase()
          .includes(search);
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [applications, filter, query]);

  return (
    <div className="stack">
      <ApplicationStats applications={applications} />

      <Card
        title="History"
        subtitle="Update status as replies arrive."
        actions={
          <div className="row">
            <Input
              className="input-sm"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search company or role"
              style={{ width: 200 }}
            />
            <Select
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value as 'all' | ApplicationStatus)
              }
              style={{ width: 140 }}
            >
              <MenuItem value="all">All statuses</MenuItem>
              {APPLICATION_STATUS_OPTIONS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
            <Button size="sm" startIcon={<DownloadIcon />} onClick={onExport}>
              Export
            </Button>
          </div>
        }
      >
        {visible.length === 0 ? (
          <EmptyState
            title="No applications yet"
            body="Tailor a job from the side panel, fill its form, then record it here."
            illustrationSrc="/illustrations/interview.webp"
            illustrationAlt="Two people in a job interview"
            action={
              <FileButton
                accept="application/json"
                onFile={onImport}
                variant="default"
                startIcon={<UploadFileIcon />}
              >
                Import
              </FileButton>
            }
          />
        ) : (
          <ApplicationsTable
            applications={visible}
            onUpdate={onUpdate}
            onDelete={setDeleteTarget}
          />
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete application?"
        body={
          deleteTarget
            ? `Remove the record for ${deleteTarget.job.title} at ${
                deleteTarget.job.company || 'this company'
              }? The job and CV version stay in local storage.`
            : ''
        }
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
