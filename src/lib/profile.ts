import type { Profile } from '~/lib/types';

export function emptyProfile(): Profile {
  return {
    id: 'me',
    fullName: '',
    headline: '',
    email: '',
    phone: '',
    location: '',
    links: {},
    summary: '',
    skills: [],
    languages: [],
    experience: [],
    education: [],
    projects: [],
    certifications: [],
    updatedAt: Date.now(),
  };
}

export function profileCompleteness(profile: Profile): {
  pct: number;
  missing: string[];
} {
  const missing: string[] = [];
  const checks: { ok: boolean; label: string; weight: number }[] = [
    { ok: profile.fullName.trim().length > 0, label: 'Full name', weight: 1 },
    { ok: profile.headline.trim().length > 0, label: 'Headline', weight: 1 },
    { ok: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(profile.email), label: 'Email', weight: 1 },
    { ok: profile.phone.trim().length > 0, label: 'Phone', weight: 1 },
    { ok: profile.location.trim().length > 0, label: 'Location', weight: 1 },
    { ok: profile.summary.trim().length >= 80, label: 'Summary (80+ chars)', weight: 1 },
    { ok: profile.skills.length >= 3, label: 'At least 3 skills', weight: 1 },
    {
      ok: profile.experience.length > 0 && profile.experience.some((e) => e.bullets.length > 0),
      label: 'One experience with bullets',
      weight: 2,
    },
    { ok: profile.education.length > 0, label: 'Education', weight: 1 },
    {
      ok: Boolean(profile.links.linkedin || profile.links.portfolio || profile.links.github),
      label: 'One profile link',
      weight: 1,
    },
  ];

  const total = checks.reduce((sum, check) => sum + check.weight, 0);
  const earned = checks.reduce(
    (sum, check) => sum + (check.ok ? check.weight : 0),
    0,
  );
  for (const check of checks) if (!check.ok) missing.push(check.label);

  return { pct: Math.round((earned / total) * 100), missing };
}

export function mergeImportedProfile(
  current: Profile,
  imported: Profile,
): Profile {
  const text = (next: string | undefined, previous: string | undefined) =>
    next && next.trim() ? next : previous ?? '';
  const list = <T>(next: T[], previous: T[]) =>
    next.length > 0 ? next : previous;

  return {
    ...current,
    id: 'me',
    fullName: text(imported.fullName, current.fullName),
    headline: text(imported.headline, current.headline),
    email: text(imported.email, current.email),
    phone: text(imported.phone, current.phone),
    location: text(imported.location, current.location),
    links: {
      linkedin: text(imported.links.linkedin, current.links.linkedin),
      github: text(imported.links.github, current.links.github),
      portfolio: text(imported.links.portfolio, current.links.portfolio),
    },
    summary: text(imported.summary, current.summary),
    skills: list(imported.skills, current.skills),
    languages: list(imported.languages, current.languages),
    experience: list(imported.experience, current.experience),
    education: list(imported.education, current.education),
    projects: list(imported.projects, current.projects),
    certifications: list(imported.certifications, current.certifications),
    updatedAt: Date.now(),
  };
}

export function profileToFacts(profile: Profile): string {
  return JSON.stringify(
    {
      fullName: profile.fullName,
      headline: profile.headline,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      links: profile.links,
      summary: profile.summary,
      skills: profile.skills,
      languages: profile.languages,
      experience: profile.experience,
      education: profile.education,
      projects: profile.projects,
      certifications: profile.certifications,
    },
    null,
    2,
  );
}
