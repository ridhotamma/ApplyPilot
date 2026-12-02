import { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
} from '../../../src/ui/components';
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

function statusTone(
  status: ApplicationStatus,
): 'neutral' | 'accent' | 'good' | 'warn' | 'bad' {
  switch (status) {
    case 'applied':
    case 'interview':
    case 'offer':
      return 'good';
    case 'ready':
      return 'accent';
    case 'external':
      return 'warn';
    case 'failed':
    case 'rejected':
      return 'bad';
    default:
      return 'neutral';
  }
}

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
      <div className="dashboard-grid">
        <div className="card kpi">
          <span className="kpi-value">{counts.total}</span>
          <span className="kpi-label">Applications tracked</span>
        </div>
        <div className="card kpi">
          <span className="kpi-value">{counts.applied}</span>
          <span className="kpi-label">Submitted</span>
        </div>
        <div className="card kpi">
          <span className="kpi-value">{counts.active}</span>
          <span className="kpi-label">In play</span>
        </div>
        <div className="card kpi">
          <span className="kpi-value">{counts.offers}</span>
          <span className="kpi-label">Offers</span>
        </div>
      </div>

      <Card
        title="Application history"
        subtitle="Everything stays local. Update the status as replies arrive."
        actions={
          <div className="row">
            <Input
              className="input-sm"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search company or role"
              style={{ width: 180 }}
            />
            <Select
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value as 'all' | ApplicationStatus)
              }
              style={{ width: 140 }}
            >
              <option value="all">All statuses</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            <Button size="sm" onClick={onExport}>
              Export JSON
            </Button>
          </div>
        }
      >
        {visible.length === 0 ? (
          <EmptyState
            title="No applications yet"
            body="Tailor a job from the side panel and fill its form. Every attempt lands here with its status and documents."
            action={
              <label className="btn btn-default btn-sm">
                Import JSON
                <input
                  type="file"
                  accept="application/json"
                  hidden
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) onImport(file);
                    event.target.value = '';
                  }}
                />
              </label>
            }
          />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Platform</th>
                  <th>Status</th>
                  <th>Updated</th>
                  <th>Score</th>
                  <th>Notes</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visible.map((application) => (
                  <tr key={application.id}>
                    <td>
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
                    </td>
                    <td className="small">
                      {PLATFORM_LABELS[application.job.platform]}
                    </td>
                    <td>
                      <Select
                        value={application.status}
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
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </Select>
                      <div className="mt-2">
                        <Badge tone={statusTone(application.status)}>
                          {application.status}
                        </Badge>
                      </div>
                    </td>
                    <td className="small muted">
                      {formatDate(
                        application.appliedAt ??
                          application.createdAt,
                      )}
                    </td>
                    <td className="small strong">
                      {application.job.score ?? '—'}
                    </td>
                    <td>
                      <NoteCell
                        value={application.notes ?? ''}
                        onCommit={(notes) =>
                          onUpdate(application.id, { notes })
                        }
                      />
                    </td>
                    <td>
                      <div className="row">
                        <a
                          href={application.job.url}
                          target="_blank"
                          rel="noreferrer"
                          className="small"
                        >
                          Open
                        </a>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete the record for ${application.job.title}? The job and CV version stay in local storage.`,
                              )
                            ) {
                              onDelete(application.id);
                            }
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
