import { useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FileButton,
  Input,
  Select,
} from '../../../src/ui/components';
import { ConfirmDialog } from '../../../src/ui/ConfirmDialog';
import {
  DeleteIcon,
  DownloadIcon,
  OpenInNewIcon,
  UploadFileIcon,
} from '../../../src/ui/icons';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { PLATFORM_LABELS } from '../../../src/lib/constants';
import type { Application, ApplicationStatus } from '../../../src/lib/types';
import { formatDate, truncate } from '../../../src/lib/util';

const STATUS_OPTIONS: { value: ApplicationStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'ready', label: 'Ready' },
  { value: 'applied', label: 'Applied' },
  { value: 'external', label: 'Handed off' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'failed', label: 'Failed' },
  { value: 'skipped', label: 'Skipped' },
];

function NoteCell({
  value,
  onCommit,
}: {
  value: string;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  return (
    <Input
      className="input-sm"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== value) onCommit(draft);
      }}
      placeholder="Add a note…"
      style={{ minWidth: 150 }}
    />
  );
}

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

  const counts = useMemo(() => {
    return {
      total: applications.length,
      applied: applications.filter((app) =>
        ['applied', 'interview', 'offer'].includes(app.status),
      ).length,
      active: applications.filter((app) =>
        ['applied', 'external', 'interview'].includes(app.status),
      ).length,
      offers: applications.filter((app) => app.status === 'offer').length,
    };
  }, [applications]);

  return (
    <div className="stack">
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
          gap: 2,
        }}
      >
        <Card>
          <Typography
            variant="h1"
            sx={{ fontSize: 40, fontWeight: 500, lineHeight: 1.1 }}
          >
            {counts.total}
          </Typography>
          <Typography
            variant="caption"
            sx={{ fontWeight: 700, color: 'text.secondary' }}
          >
            Tracked
          </Typography>
        </Card>
        <Card>
          <Typography
            variant="h1"
            sx={{ fontSize: 40, fontWeight: 500, lineHeight: 1.1 }}
          >
            {counts.applied}
          </Typography>
          <Typography
            variant="caption"
            sx={{ fontWeight: 700, color: 'text.secondary' }}
          >
            Submitted
          </Typography>
        </Card>
        <Card>
          <Typography
            variant="h1"
            sx={{ fontSize: 40, fontWeight: 500, lineHeight: 1.1 }}
          >
            {counts.active}
          </Typography>
          <Typography
            variant="caption"
            sx={{ fontWeight: 700, color: 'text.secondary' }}
          >
            In play
          </Typography>
        </Card>
        <Card>
          <Typography
            variant="h1"
            sx={{ fontSize: 40, fontWeight: 500, lineHeight: 1.1 }}
          >
            {counts.offers}
          </Typography>
          <Typography
            variant="caption"
            sx={{ fontWeight: 700, color: 'text.secondary' }}
          >
            Offers
          </Typography>
        </Card>
      </Box>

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
              {STATUS_OPTIONS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
            <Button
              size="sm"
              startIcon={<DownloadIcon />}
              onClick={onExport}
            >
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
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 900 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Role</TableCell>
                  <TableCell>Platform</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Updated</TableCell>
                  <TableCell>Fit</TableCell>
                  <TableCell>Notes</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((application) => (
                  <TableRow key={application.id} hover>
                    <TableCell>
                      <div className="strong">
                        {truncate(application.job.title, 48)}
                      </div>
                      <div className="tiny muted">
                        {application.job.company || 'Unknown company'}
                      </div>
                      {application.duplicateOf && (
                        <div className="mt-2">
                          <Badge tone="warn">possible duplicate</Badge>
                        </div>
                      )}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {PLATFORM_LABELS[application.job.platform]}
                    </TableCell>
                    <TableCell>
                      <Select
                        value={application.status}
                        style={{ minWidth: 130, maxWidth: 160 }}
                        onChange={(event) => {
                          const status = event.target.value as ApplicationStatus;
                          onUpdate(application.id, {
                            status,
                            appliedAt:
                              status === 'applied'
                                ? application.appliedAt ?? Date.now()
                                : application.appliedAt,
                          });
                        }}
                      >
                        {STATUS_OPTIONS.map((option) => (
                          <MenuItem key={option.value} value={option.value}>
                            {option.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {formatDate(
                        application.appliedAt ??
                          application.createdAt,
                      )}
                    </TableCell>
                    <TableCell className="strong">
                      {application.job.score ?? '—'}
                    </TableCell>
                    <TableCell>
                      <NoteCell
                        value={application.notes ?? ''}
                        onCommit={(notes) =>
                          onUpdate(application.id, { notes })
                        }
                      />
                    </TableCell>
                    <TableCell align="right">
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        <Link
                          href={application.job.url}
                          target="_blank"
                          rel="noreferrer"
                          underline="hover"
                          sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 0.5,
                            fontSize: 14,
                            fontWeight: 600,
                          }}
                        >
                          Open
                          <OpenInNewIcon sx={{ fontSize: 16 }} />
                        </Link>
                        <Button
                          size="sm"
                          variant="ghost"
                          startIcon={<DeleteIcon />}
                          onClick={() => setDeleteTarget(application)}
                        >
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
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
