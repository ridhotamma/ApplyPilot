import { isSameDay } from '~/lib/dedupe';
import type { Application, ApplicationStatus } from '~/lib/types';

export const APPLICATION_STATUS_OPTIONS: { value: ApplicationStatus; label: string }[] = [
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

export type StatusTone = 'neutral' | 'good' | 'warn' | 'bad';

export function statusTone(status: ApplicationStatus | undefined): StatusTone {
  switch (status) {
    case 'applied':
    case 'interview':
    case 'offer':
      return 'good';
    case 'external':
      return 'warn';
    case 'failed':
    case 'rejected':
      return 'bad';
    default:
      return 'neutral';
  }
}

export function applicationStats(applications: Application[]): {
  total: number;
  submitted: number;
  inPlay: number;
  offers: number;
} {
  return {
    total: applications.length,
    submitted: applications.filter((app) =>
      ['applied', 'interview', 'offer'].includes(app.status),
    ).length,
    inPlay: applications.filter((app) =>
      ['applied', 'external', 'interview'].includes(app.status),
    ).length,
    offers: applications.filter((app) => app.status === 'offer').length,
  };
}

const APPLIED_TODAY_STATUSES: ApplicationStatus[] = [
  'applied',
  'external',
  'interview',
  'offer',
];

export function countAppliedTodayFrom(
  applications: Application[],
  now = Date.now(),
): number {
  return applications.filter(
    (app) =>
      APPLIED_TODAY_STATUSES.includes(app.status) &&
      Boolean(app.appliedAt) &&
      isSameDay(app.appliedAt, now),
  ).length;
}
