import type { Application, Job } from '~/lib/types';

const COMPANY_SUFFIXES = new RegExp(
  '\\b(pt|cv|tbk|inc|incorporated|ltd|limited|llc|corp|corporation|co|company|group|holdings|indonesia|id)\\b',
  'g',
);

export function normalizeCompany(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(COMPANY_SUFFIXES, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const TITLE_NOISE = new RegExp(
  '\\b(senior|sr|junior|jr|lead|staff|principal|head|manager|intern|internship|contract|fulltime|full time|part time|remote|hybrid|onsite|on site|urgent|hiring)\\b',
  'g',
);

export function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .replace(TITLE_NOISE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(value: string): string[] {
  return normalizeTitle(value)
    .split(' ')
    .filter((t) => t.length > 1);
}

export function titleSimilarity(a: string, b: string): number {
  const left = new Set(tokens(a));
  const right = new Set(tokens(b));
  if (left.size === 0 || right.size === 0) return 0;

  let overlap = 0;
  for (const token of left) {
    if (right.has(token)) overlap += 1;
  }
  const union = new Set([...left, ...right]).size;
  const jaccard = overlap / union;

  const roleWords = [
    'engineer',
    'developer',
    'programmer',
    'designer',
    'analyst',
    'scientist',
    'manager',
    'architect',
    'administrator',
    'specialist',
  ];
  const sharesRole = roleWords.some((word) => left.has(word) && right.has(word));

  return Math.min(1, jaccard + (sharesRole ? 0.15 : 0));
}

export function findDuplicate(
  job: Pick<Job, 'url' | 'company' | 'title'>,
  applications: Application[],
): Application | undefined {
  const company = normalizeCompany(job.company);
  if (!company) return undefined;

  for (const app of applications) {
    if (!app.job) continue;
    if (app.job.url === job.url) return app;
    if (normalizeCompany(app.job.company) !== company) continue;
    if (titleSimilarity(app.job.title, job.title) >= 0.82) return app;
  }
  return undefined;
}

export function isSameDay(ts: number | undefined, now = Date.now()): boolean {
  if (!ts) return false;
  const a = new Date(ts);
  const b = new Date(now);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
