import type { Profile } from './types';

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

export function sampleProfile(): Profile {
  return {
    id: 'me',
    fullName: 'Dimas Prakoso',
    headline: 'Senior Backend Engineer',
    email: 'dimas.prakoso@example.com',
    phone: '+62 812 3456 7890',
    location: 'Jakarta, Indonesia',
    links: {
      linkedin: 'https://linkedin.com/in/dimasprakoso',
      github: 'https://github.com/dimasprakoso',
      portfolio: 'https://dimasprakoso.dev',
    },
    summary:
      'Backend engineer with 5+ years building high-throughput payment and marketplace systems. Focused on Go, distributed systems, and reliability. Comfortable owning a service from design through on-call.',
    skills: [
      'Go',
      'TypeScript',
      'Node.js',
      'PostgreSQL',
      'Redis',
      'Kafka',
      'Kubernetes',
      'Docker',
      'AWS',
      'gRPC',
      'REST APIs',
      'CI/CD',
      'Observability',
      'System Design',
    ],
    languages: [
      { name: 'Indonesian', level: 'Native' },
      { name: 'English', level: 'Professional' },
    ],
    experience: [
      {
        id: 'exp_tokopedia',
        company: 'Tokopedia',
        title: 'Senior Software Engineer',
        start: '2022-03',
        end: 'present',
        location: 'Jakarta, Indonesia',
        bullets: [
          'Led the redesign of the checkout orchestration service in Go, reducing p95 latency by 38% during peak campaigns.',
          'Designed an idempotency layer on PostgreSQL and Redis that eliminated duplicate payment captures across retries.',
          'Introduced Kafka-based outbox events, cutting order-status sync lag from minutes to under two seconds.',
          'Mentored four engineers and ran the backend design review guild.',
        ],
        tech: ['Go', 'PostgreSQL', 'Redis', 'Kafka', 'Kubernetes'],
      },
      {
        id: 'exp_traveloka',
        company: 'Traveloka',
        title: 'Software Engineer',
        start: '2020-01',
        end: '2022-02',
        location: 'Jakarta, Indonesia',
        bullets: [
          'Built payment gateway integrations in TypeScript and Node.js for six providers, handling retries and reconciliation.',
          'Reduced failed bookings by 21% by adding provider health checks and fallback routing.',
          'Automated settlement reconciliation, replacing a manual spreadsheet process used by the finance team.',
        ],
        tech: ['TypeScript', 'Node.js', 'PostgreSQL', 'AWS', 'Docker'],
      },
      {
        id: 'exp_bukalapak',
        company: 'Bukalapak',
        title: 'Backend Engineer Intern',
        start: '2019-06',
        end: '2019-12',
        location: 'Jakarta, Indonesia',
        bullets: [
          'Built internal tooling in Python and Django for seller onboarding operations.',
          'Wrote integration tests that raised coverage of the onboarding service from 54% to 81%.',
        ],
        tech: ['Python', 'Django', 'PostgreSQL'],
      },
    ],
    education: [
      {
        id: 'edu_ui',
        school: 'Universitas Indonesia',
        degree: 'Bachelor of Computer Science',
        field: 'Computer Science',
        start: '2015-08',
        end: '2019-05',
        notes: 'GPA 3.62/4.00',
      },
    ],
    projects: [
      {
        id: 'proj_ledger',
        name: 'ledger-reconcile',
        description:
          'Open-source CLI that reconciles payment provider settlements against internal ledgers.',
        bullets: [
          'Supports CSV and API sources with deterministic dry-run diffs.',
          'Used by two small merchants in production.',
        ],
        link: 'https://github.com/dimasprakoso/ledger-reconcile',
        tech: ['Go', 'PostgreSQL'],
      },
    ],
    certifications: [
      {
        id: 'cert_aws',
        name: 'AWS Certified Solutions Architect – Associate',
        issuer: 'Amazon Web Services',
        year: '2023',
      },
    ],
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

  const total = checks.reduce((sum, c) => sum + c.weight, 0);
  const earned = checks.reduce((sum, c) => sum + (c.ok ? c.weight : 0), 0);
  for (const c of checks) if (!c.ok) missing.push(c.label);

  return { pct: Math.round((earned / total) * 100), missing };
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
