import { describe, expect, test } from 'bun:test';
import { coverLetterText } from '~/lib/cover-letter';
import { DEFAULT_SETTINGS } from '~/lib/constants';
import { findDuplicate, normalizeCompany, titleSimilarity } from '~/lib/dedupe';
import { detectLanguage, resolveLanguage } from '~/lib/language';
import { validateGenerated } from '~/lib/llm';
import { sampleProfile } from '~/lib/sample-profile';
import { scoreJob, scoreJobRecord } from '~/lib/scoring';
import { canonicalizeSkill, extractSkillCounts } from '~/lib/skills';
import type { Job } from '~/lib/types';
import { canonicalUrl, countWords, uniqueStrings } from '~/lib/util';

function baseJob(overrides: Partial<Job> = {}): Job {
  return {
    id: 'job_1',
    platform: 'generic',
    url: 'https://example.com/job/1',
    title: 'Senior Backend Engineer',
    company: 'Acme',
    location: 'Jakarta, Indonesia',
    description:
      'We are looking for a backend engineer with Go, Kubernetes, PostgreSQL and Kafka experience.',
    status: 'shortlisted',
    capturedAt: Date.now(),
    ...overrides,
  };
}

describe('skills', () => {
  test('canonicalizes aliases', () => {
    expect(canonicalizeSkill('reactjs')).toBe('React');
    expect(canonicalizeSkill('k8s')).toBe('Kubernetes');
    expect(canonicalizeSkill('Custom Skill')).toBe('Custom Skill');
  });

  test('extracts skill counts from text', () => {
    const counts = extractSkillCounts('Go and kubernetes, plus more go.');
    expect(counts.get('Go')).toBe(2);
    expect(counts.get('Kubernetes')).toBe(1);
  });
});

describe('scoring', () => {
  test('scores matching profile and attaches results to a job record', () => {
    const profile = sampleProfile();
    const job = baseJob();
    const result = scoreJob(profile, job, DEFAULT_SETTINGS);
    expect(result.score).toBeGreaterThan(30);
    expect(result.matchedSkills).toContain('Go');
    expect(result.matchedSkills).toContain('Kubernetes');

    const scored = scoreJobRecord(profile, job, DEFAULT_SETTINGS);
    expect(scored.job.score).toBe(scored.result.score);
    expect(scored.job.matchedSkills).toEqual(scored.result.matchedSkills);
  });

  test('penalizes missing must-have keywords', () => {
    const profile = sampleProfile();
    const job = baseJob();
    const settings = { ...DEFAULT_SETTINGS, mustHaveKeywords: ['rust'] };
    const baseline = scoreJob(profile, job, DEFAULT_SETTINGS);
    const penalized = scoreJob(profile, job, settings);
    expect(penalized.score).toBeLessThan(baseline.score);
    expect(penalized.reasons.some((reason) => reason.includes('rust'))).toBe(true);
  });
});

describe('dedupe', () => {
  test('normalizes company names and matches similar roles', () => {
    expect(normalizeCompany('PT Tokopedia Tbk')).toBe('tokopedia');
    expect(titleSimilarity('Senior Backend Engineer', 'Backend Engineer')).toBe(1);
  });

  test('finds duplicate applications', () => {
    const previous = {
      id: 'app_1',
      jobId: 'job_1',
      job: baseJob({ company: 'PT Acme Indonesia', title: 'Backend Engineer' }),
      cvVersionId: 'cv_1',
      status: 'applied' as const,
      createdAt: 1,
    };
    expect(
      findDuplicate(
        { url: 'https://example.com/job/2', company: 'Acme', title: 'Senior Backend Engineer' },
        [previous],
      ),
    ).toBe(previous);
  });
});

describe('language', () => {
  test('detects Indonesian job descriptions', () => {
    const text =
      'Kami mencari kandidat yang memiliki pengalaman kerja dengan kemampuan tanggung jawab dan persyaratan yang jelas.';
    expect(detectLanguage(text)).toBe('id');
    expect(resolveLanguage(text, 'en')).toBe('en');
  });
});

describe('cover letter', () => {
  test('joins sections consistently', () => {
    const text = coverLetterText({
      greeting: ' Dear Hiring Manager, ',
      paragraphs: ['First  paragraph.', 'Second paragraph.'],
      closing: 'Sincerely,\nCandidate',
      fullText: '',
    });
    expect(text).toBe(
      'Dear Hiring Manager,\n\nFirst paragraph.\n\nSecond paragraph.\n\nSincerely,\nCandidate',
    );
    expect(countWords(text)).toBe(9);
  });
});

describe('LLM output validation', () => {
  const profile = sampleProfile();
  const valid = {
    language: 'en' as const,
    headline: 'Backend Engineer',
    summary:
      'Backend engineer focused on reliable payment systems and distributed services.',
    experience: [
      {
        id: 'exp_tokopedia',
        bullets: ['Led the checkout orchestration redesign in Go.'],
      },
    ],
    skills: ['Go', 'K8s'],
    matchedKeywords: ['Go'],
    gaps: [],
    coverLetter: {
      greeting: 'Dear Hiring Manager,',
      paragraphs: ['First paragraph about the role.', 'Second paragraph about impact.'],
      closing: 'Sincerely,\nDimas',
    },
  };

  test('accepts valid output and canonicalizes skills', () => {
    const result = validateGenerated(valid, profile, 'en');
    expect(result.errors).toEqual([]);
    expect(result.docs.skills).toEqual(['Go', 'Kubernetes']);
  });

  test('rejects unknown experience ids, invented skills, and unknown years', () => {
    const result = validateGenerated(
      {
        ...valid,
        headline: 'Backend Engineer 2027',
        experience: [{ id: 'exp_fake', bullets: ['Led everything.'] }],
        skills: ['Blockchain'],
      },
      profile,
      'en',
    );
    expect(result.errors.some((error) => error.includes('exp_fake'))).toBe(true);
    expect(result.errors.some((error) => error.includes('2027'))).toBe(true);
    expect(result.warnings.some((warning) => warning.includes('Blockchain'))).toBe(
      true,
    );
  });
});

describe('util', () => {
  test('canonicalizes URLs and deduplicates strings', () => {
    expect(
      canonicalUrl('https://example.com/job/1/?utm_source=x&jk=abc#apply'),
    ).toBe('https://example.com/job/1?jk=abc');
    expect(uniqueStrings([' Go ', 'go', 'TypeScript', ''])).toEqual(['Go', 'TypeScript']);
  });
});
