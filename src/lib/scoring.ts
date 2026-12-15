import { extractSkillCounts, profileSkillSet } from '~/lib/skills';
import type { Job, Profile, ScoreResult, Settings } from '~/lib/types';
import { clamp } from '~/lib/util';

const TITLE_STOP = new Set([
  'senior',
  'sr',
  'junior',
  'jr',
  'lead',
  'staff',
  'principal',
  'head',
  'manager',
  'intern',
  'internship',
  'remote',
  'hybrid',
  'onsite',
  'contract',
  'fulltime',
  'full',
  'time',
  'part',
  'urgent',
  'hiring',
  'at',
  'the',
  'a',
  'an',
  'of',
  'and',
  'for',
  'in',
  'id',
]);

const LEVEL_WORDS: { regex: RegExp; level: number }[] = [
  { regex: /\bintern|magang\b/i, level: 1 },
  { regex: /\bjunior|\bjr\b|entry.level\b/i, level: 2 },
  { regex: /\bmid\b|intermediate\b/i, level: 3 },
  { regex: /\bsenior|\bsr\b\b/i, level: 4 },
  { regex: /\blead\b|\bprincipal\b|\bstaff\b|\bhead\b|\bmanager\b/i, level: 5 },
];

const ROLE_FAMILIES: { name: string; regex: RegExp }[] = [
  { name: 'backend', regex: /back.?end|server.?side|api|platform/i },
  { name: 'frontend', regex: /front.?end|ui engineer|react|vue|angular/i },
  { name: 'fullstack', regex: /full.?stack/i },
  { name: 'mobile', regex: /mobile|android|ios|flutter|react native/i },
  { name: 'data', regex: /data|analytics|business intelligence|\bbi\b/i },
  { name: 'ml', regex: /machine learning|\bml\b|\bai\b|data scientist|artificial intelligence/i },
  { name: 'devops', regex: /devops|\bsre\b|platform engineer|infrastructure|cloud engineer/i },
  { name: 'qa', regex: /\bqa\b|quality assurance|test engineer|sdet/i },
  { name: 'security', regex: /security|appsec|penetration/i },
  { name: 'product', regex: /product manager|product owner|product lead/i },
  { name: 'design', regex: /designer|ux|ui\/ux|product design/i },
];

function titleTokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .split(/\s+/)
    .map((token) => token.replace(/\.$/, ''))
    .filter((token) => token.length > 1 && !TITLE_STOP.has(token));
}

function roleFamily(value: string): string | undefined {
  return ROLE_FAMILIES.find((family) => family.regex.test(value))?.name;
}

function levelFromTitle(title: string): number | undefined {
  return LEVEL_WORDS.find(({ regex }) => regex.test(title))?.level;
}

function yearsOfExperience(profile: Profile): number {
  const starts = profile.experience
    .map((exp) => Number.parseInt(exp.start.slice(0, 4), 10))
    .filter((year) => Number.isFinite(year) && year > 1970);
  const ends = profile.experience
    .filter((exp) => !/present|now|current/i.test(exp.end))
    .map((exp) => Number.parseInt(exp.end.slice(0, 4), 10))
    .filter((year) => Number.isFinite(year) && year > 1970);

  if (starts.length === 0) return 0;

  const earliest = Math.min(...starts);
  const latest = ends.length > 0 ? Math.max(...ends) : new Date().getFullYear();
  return clamp(latest - earliest, 0, 30);
}

function titleSimilarityFor(profile: Profile, jobTitle: string): number {
  const targets = [
    profile.headline,
    ...profile.experience.slice(0, 2).map((exp) => exp.title),
  ].filter(Boolean);

  const jobTokens = new Set(titleTokens(jobTitle));
  if (jobTokens.size === 0) return 0.5;

  let best = 0;
  for (const target of targets) {
    const targetTokens = new Set(titleTokens(target));
    if (targetTokens.size === 0) continue;

    let overlap = 0;
    for (const token of targetTokens) {
      if (jobTokens.has(token)) overlap += 1;
    }
    const union = new Set([...targetTokens, ...jobTokens]).size;
    let score = union > 0 ? overlap / union : 0;

    if (overlap > 0) score += 0.15;
    const targetFamily = roleFamily(target);
    const jobFamily = roleFamily(jobTitle);
    if (targetFamily && targetFamily === jobFamily) score += 0.3;
    else if (targetFamily && jobFamily && targetFamily !== jobFamily) score -= 0.1;

    best = Math.max(best, score);
  }
  return clamp(best, 0, 1);
}

function seniorityFit(profile: Profile, job: Job): number {
  const years = yearsOfExperience(profile);
  const currentTitle = profile.experience[0]?.title ?? profile.headline;
  const profileLevel =
    levelFromTitle(currentTitle) ??
    (years < 2 ? 2 : years < 5 ? 3 : years < 8 ? 4 : 5);
  const jobLevel = levelFromTitle(job.title);

  let titleScore = 0.65;
  if (jobLevel !== undefined) {
    const diff = Math.abs(jobLevel - profileLevel);
    titleScore = diff === 0 ? 1 : diff === 1 ? 0.7 : 0.35;
  }

  const requiredMatch = /(\d{1,2})\s*\+?\s*(?:years|tahun|yrs)/i.exec(
    `${job.description ?? ''} ${job.title}`,
  );
  const requiredYears = requiredMatch
    ? Number.parseInt(requiredMatch[1] ?? '', 10)
    : undefined;

  let yearScore = 0.65;
  if (requiredYears !== undefined && Number.isFinite(requiredYears)) {
    if (years >= requiredYears) yearScore = 1;
    else if (years + 1 >= requiredYears) yearScore = 0.75;
    else yearScore = 0.4;
  }

  return jobLevel !== undefined || requiredYears !== undefined
    ? titleScore * 0.6 + yearScore * 0.4
    : 0.65;
}

function locationFit(profile: Profile, job: Job): number {
  const jobLocation = (job.location ?? '').toLowerCase();
  const profileLocation = profile.location.toLowerCase();
  if (!jobLocation) return 0.65;
  if (/remote|anywhere|wfh|work from home|fully remote/.test(jobLocation)) return 1;
  if (/hybrid/.test(jobLocation)) return 0.92;

  const profileCity = profileLocation.split(',')[0]?.trim() ?? '';
  if (profileCity && jobLocation.includes(profileCity)) return 1;
  if (/indonesia|jakarta|bandung|surabaya|yogyakarta|remote/.test(jobLocation)) return 0.78;
  return 0.4;
}

function freshnessFit(postedAt: string | undefined): number {
  if (!postedAt) return 0.65;
  const value = postedAt.toLowerCase();
  let days: number | undefined;

  if (/just posted|today|baru saja|hari ini/.test(value)) days = 0;
  else if (/yesterday|kemarin/.test(value)) days = 1;
  else {
    const relative = /(\d+)\s*(?:\+|plus)?\s*(d|day|days|h|hour|hours|w|week|weeks|mo|month|months)\b/.exec(
      value,
    );
    if (relative) {
      const amount = Number.parseInt(relative[1] ?? '0', 10);
      const unit = relative[2] ?? 'd';
      if (unit.startsWith('h')) days = 0;
      else if (unit.startsWith('w')) days = amount * 7;
      else if (unit.startsWith('mo')) days = amount * 30;
      else days = amount;
    } else {
      const parsed = Date.parse(postedAt);
      if (Number.isFinite(parsed)) {
        days = Math.max(0, Math.floor((Date.now() - parsed) / 86_400_000));
      }
    }
  }

  if (days === undefined) return 0.65;
  if (days <= 3) return 1;
  if (days <= 7) return 0.9;
  if (days <= 14) return 0.75;
  if (days <= 30) return 0.55;
  return 0.3;
}

export function scoreJob(profile: Profile, job: Job, settings: Settings): ScoreResult {
  const text = `${job.title}\n${job.description ?? ''}\n${job.snippet ?? ''}`;
  const jdCounts = extractSkillCounts(text);
  const ranked = [...jdCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([skill]) => skill);

  const profileSkills = profileSkillSet(profile);
  const matched = ranked.filter((skill) => profileSkills.has(skill));
  const missing = ranked.filter((skill) => !profileSkills.has(skill));

  let skillCoverage: number;
  if (profileSkills.size === 0) skillCoverage = 0.25;
  else if (ranked.length === 0) skillCoverage = 0.55;
  else {
    const denominator = clamp(ranked.length, 4, 12);
    skillCoverage = clamp(matched.length / denominator, 0, 1);
  }

  const titleScore = titleSimilarityFor(profile, job.title);
  const seniority = seniorityFit(profile, job);
  const location = locationFit(profile, job);
  const freshness = freshnessFit(job.postedAt);

  let score =
    100 *
    (0.4 * skillCoverage +
      0.25 * titleScore +
      0.15 * seniority +
      0.1 * location +
      0.1 * freshness);

  const reasons: string[] = [];
  reasons.push(
    ranked.length > 0
      ? `${matched.length} of ${ranked.length} identified skill terms matched`
      : 'No explicit skill terms found in the description',
  );

  if (titleScore >= 0.75) reasons.push('Job title closely matches your headline');
  else if (titleScore >= 0.45) reasons.push('Job title is adjacent to your role');
  else reasons.push('Job title differs from your target role');

  if (seniority >= 0.8) reasons.push('Seniority looks aligned');
  else if (seniority < 0.5) reasons.push('Seniority may be a stretch or a step down');

  if (location >= 0.9) reasons.push('Location or remote policy fits');
  else if (location < 0.5) reasons.push('Location may not fit');

  if (freshness >= 0.9) reasons.push('Posted recently');
  else if (freshness < 0.4) reasons.push('Posting looks stale');

  const mustHave = settings.mustHaveKeywords
    .map((keyword) => keyword.trim().toLowerCase())
    .filter(Boolean);
  const missingMustHave = mustHave.filter(
    (keyword) => !text.toLowerCase().includes(keyword),
  );
  if (missingMustHave.length > 0) {
    const penalty = Math.min(24, missingMustHave.length * 12);
    score -= penalty;
    reasons.push(`Missing must-have keyword: ${missingMustHave.join(', ')}`);
  }

  return {
    score: Math.round(clamp(score, 0, 100)),
    matchedSkills: matched.slice(0, 12),
    missingSkills: missing.slice(0, 10),
    reasons,
  };
}

export function scoreJobRecord(
  profile: Profile,
  job: Job,
  settings: Settings,
): { job: Job; result: ScoreResult } {
  const result = scoreJob(profile, job, settings);
  return {
    result,
    job: {
      ...job,
      score: result.score,
      matchedSkills: result.matchedSkills,
      missingSkills: result.missingSkills,
      reasons: result.reasons,
    },
  };
}
