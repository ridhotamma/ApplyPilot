import { useEffect, useState } from 'react';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { APPLICATION_STATUS_OPTIONS } from '~/lib/applications';
import { PLATFORM_LABELS } from '~/lib/constants';
import type { Application, ApplicationStatus } from '~/lib/types';
import { formatDate, truncate } from '~/lib/util';
import { Badge, Button, Input, Select } from '~/ui/components';
import { DeleteIcon, OpenInNewIcon } from '~/ui/icons';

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

export function ApplicationsTable({
  applications,
  onUpdate,
  onDelete,
}: {
  applications: Application[];
  onUpdate: (id: string, patch: Partial<Application>) => void;
  onDelete: (application: Application) => void;
}) {
  return (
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
          {applications.map((application) => (
            <TableRow key={application.id} hover>
              <TableCell>
                <div className="strong">{truncate(application.job.title, 48)}</div>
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
                  {APPLICATION_STATUS_OPTIONS.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </Select>
              </TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                {formatDate(application.appliedAt ?? application.createdAt)}
              </TableCell>
              <TableCell className="strong">{application.job.score ?? '—'}</TableCell>
              <TableCell>
                <NoteCell
                  value={application.notes ?? ''}
                  onCommit={(notes) => onUpdate(application.id, { notes })}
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
                    onClick={() => onDelete(application)}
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
  );
}
