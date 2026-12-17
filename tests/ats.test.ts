import { describe, expect, test } from 'bun:test';
import {
  atsInputKey,
  buildAtsJobDescription,
  collectAtsAutoFillKeywords,
  evaluateAtsText,
  mergeAtsKeywordsIntoSkills,
} from '~/lib/ats';
import type { CvDocument, Job, Profile } from '~/lib/types';
import { sampleProfile } from './sample-profile';

function baseCv(): CvDocument {
  return {
    language: 'en',
    headline: 'Senior Backend Engineer',
    summary:
      'Backend engineer with 5+ years building high-throughput payment and marketplace systems.',
    experience: [],
    skills: [],
    matchedKeywords: [],
    gaps: [],
    warnings: [],
    edited: false,
    updatedAt: 0,
  };
}

function sampleCv(profile: Profile): CvDocument {
  return {
    ...baseCv(),
    summary: profile.summary,
    experience: profile.experience.map((item) => ({
      id: item.id,
      bullets: item.bullets,
    })),
    skills: profile.skills.slice(0, 10),
  };
}

function sampleJob(): Job {
  return {
    id: 'job_sample',
    platform: 'jobstreet',
    url: 'https://id.jobstreet.com/id/job/92833016',
    title: 'Senior Backend Engineer',
    company: 'PT Example Indonesia',
    location: 'Jakarta, Indonesia',
    description: [
      'Requirements:',
      '- 5+ years of experience in backend software engineering',
      '- Strong experience with Go, PostgreSQL, Redis, Kafka and Kubernetes',
      '- Experience with AWS, Docker, CI/CD and distributed systems',
      '- Bachelor degree in Computer Science or related field',
      '- Good communication and teamwork skills',
    ].join('\n'),
    language: 'en',
  };
}

const SAMPLE_RESUME_TEXT = `Dimas Prakoso
Senior Backend Engineer
dimas.prakoso@example.com | +62 812 3456 7890 | Jakarta, Indonesia | https://linkedin.com/in/dimasprakoso | https://dimasprakoso.dev

SUMMARY
Backend engineer with 5+ years building high-throughput payment and marketplace systems. Focused on Go, distributed systems, and reliability.

SKILLS
Go, TypeScript, Node.js, PostgreSQL, Redis, Kafka, Kubernetes, Docker, AWS

EXPERIENCE
Senior Software Engineer 2022-03 - present
Tokopedia, Jakarta, Indonesia
• Led the redesign of the checkout orchestration service in Go, reducing p95 latency by 38%.
• Designed an idempotency layer on PostgreSQL and Redis that eliminated duplicate payment captures across retries.
• Introduced Kafka-based outbox events, cutting order-status sync lag to under two seconds.
• Mentored four engineers and ran the backend design review guild.

Software Engineer 2020-01 - 2022-02
Traveloka, Jakarta, Indonesia
• Built payment gateway integrations in TypeScript and Node.js for six providers, handling retries and reconciliation.
• Reduced failed bookings by 21% by adding provider health checks and fallback routing.
• Automated settlement reconciliation, replacing a manual spreadsheet process used by the finance team.

EDUCATION
Bachelor of Computer Science
Universitas Indonesia
2015-08 - 2019-05

LANGUAGES
Indonesian (Native), English (Professional)`;

describe('ATS assessment', () => {
  test('builds a posting from the job title and description', () => {
    const job = sampleJob();
    expect(buildAtsJobDescription(job)).toBe(
      `${job.title}\n\n${job.description}`,
    );
  });

  test('scores a CV PDF text against the job description with evidence', () => {
    const result = evaluateAtsText(SAMPLE_RESUME_TEXT, sampleJob(), {
      now: new Date('2026-12-17'),
    });

    expect(result.readinessScore).toBeGreaterThanOrEqual(75);
    expect(result.jobMatchScore).not.toBeNull();
    expect(result.jobMatchScore!).toBeGreaterThanOrEqual(60);
    expect(['strong', 'needs-work', 'weak']).toContain(result.verdict);
    expect(result.parsed.name).toBe('Dimas Prakoso');
    expect(result.parsed.email).toBe('dimas.prakoso@example.com');
    expect(result.parsed.roleCount).toBe(2);
    expect(result.parsed.skillCount).toBeGreaterThan(0);

    const skillsRequirement = result.requirements.find((requirement) =>
      requirement.text.includes('Go, PostgreSQL, Redis, Kafka'),
    );
    expect(skillsRequirement?.status).toBe('met');
    expect(skillsRequirement?.evidence.length).toBeGreaterThan(0);

    const softRequirement = result.requirements.find((requirement) =>
      requirement.text.includes('communication and teamwork'),
    );
    expect(softRequirement?.status).toBe('missing');
    expect(result.missingSoftKeywords).toContain('communication');
    expect(result.missingKeywords).toContain('communication');

    const autoFill = collectAtsAutoFillKeywords(result);
    expect(autoFill).toContain('Communication');
    expect(autoFill).toContain('Teamwork');
    expect(autoFill).toContain('CI/CD');
    const merged = mergeAtsKeywordsIntoSkills(
      { ...sampleCv(sampleProfile()), skills: ['Go'] },
      autoFill,
    );
    expect(merged.addedKeywords).toEqual(autoFill);
    expect(merged.cv.skills).toEqual(['Go', ...autoFill]);
    expect(
      mergeAtsKeywordsIntoSkills(merged.cv, autoFill).addedKeywords,
    ).toEqual([]);

    const aligned = evaluateAtsText(
      SAMPLE_RESUME_TEXT.replace(
        'SKILLS\n',
        `SKILLS\n${autoFill.join(', ')}, `,
      ),
      sampleJob(),
      { now: new Date('2026-12-17') },
    );
    expect(aligned.jobMatchScore!).toBeGreaterThanOrEqual(90);
    expect(aligned.missingKeywords).toEqual([]);

    const missingIndex = result.requirements.findIndex(
      (requirement) => requirement.status === 'missing',
    );
    const metIndex = result.requirements.findIndex(
      (requirement) => requirement.status === 'met',
    );
    expect(missingIndex).toBeGreaterThanOrEqual(0);
    expect(metIndex).toBeGreaterThan(missingIndex);
    expect(result.issues.length).toBeGreaterThan(0);
    expect(result.issues[0]?.fix.length).toBeGreaterThan(0);
  });

  test('uses a policy without English-only writing rules for Indonesian CVs', () => {
    const result = evaluateAtsText(
      `Dimas Prakoso
Senior Backend Engineer
dimas.prakoso@example.com | +62 812 3456 7890 | Jakarta, Indonesia

SUMMARY
Backend engineer dengan pengalaman lebih dari 5 tahun membangun sistem pembayaran.

SKILLS
Go, PostgreSQL, Redis, Kafka, Kubernetes, Docker, AWS

EXPERIENCE
Senior Software Engineer 2022-03 - present
Tokopedia, Jakarta, Indonesia
• Memimpin desain ulang layanan orkestrasi checkout menggunakan Go dan menurunkan latensi p95 sebesar 38%.
• Mengembangkan lapisan idempotensi pada PostgreSQL dan Redis untuk mencegah duplikasi pembayaran.
• Memperkenalkan event outbox berbasis Kafka untuk sinkronisasi status pesanan di bawah dua detik.
• Membimbing empat engineer dan memimpin forum review desain backend.

EDUCATION
Bachelor of Computer Science
Universitas Indonesia
2015-08 - 2019-05`,
      sampleJob(),
      { now: new Date('2026-12-17'), language: 'id' },
    );

    expect(result.readinessScore).toBeGreaterThanOrEqual(80);
    expect(
      result.issues.some(
        (issue) =>
          issue.category === 'writing' ||
          issue.fix.includes('action word'),
      ),
    ).toBe(false);
  });

  test('ignores boilerplate requirement lines from the job posting', () => {
    const result = evaluateAtsText(
      SAMPLE_RESUME_TEXT,
      {
        ...sampleJob(),
        description: [
          '- Strong experience with Go and PostgreSQL',
          '- Please note that applicants must not use AI tools to generate application materials or complete assessments.',
        ].join('\n'),
      },
      { now: new Date('2026-12-17') },
    );

    expect(
      result.requirements.some((requirement) =>
        requirement.text.startsWith('Please note'),
      ),
    ).toBe(false);
    expect(result.missingKeywords).not.toContain('application');
  });

  test('rejects empty resume text', () => {
    expect(() => evaluateAtsText('   ', sampleJob())).toThrow(
      'CV has no readable text',
    );
  });

  test('input key tracks PDF inputs but ignores unrelated metadata', () => {
    const profile = sampleProfile();
    const cv = sampleCv(profile);
    const job = sampleJob();
    const base = atsInputKey(profile, cv, job);

    expect(
      atsInputKey(
        profile,
        { ...cv, updatedAt: 12345, edited: true, warnings: ['note'] },
        job,
      ),
    ).toBe(base);
    expect(
      atsInputKey(profile, { ...cv, summary: `${cv.summary} Extra.` }, job),
    ).not.toBe(base);
    expect(
      atsInputKey(profile, cv, { ...job, description: 'Different' }),
    ).not.toBe(base);
    expect(
      atsInputKey({ ...profile, phone: '+62 811 0000 0000' }, cv, job),
    ).not.toBe(base);
  });
});
