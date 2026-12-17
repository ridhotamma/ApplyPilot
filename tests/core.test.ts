import { describe, expect, test } from 'bun:test';
import { normalizeIndeedUrl } from '~/adapters/indeed';
import { normalizeJobstreetUrl } from '~/adapters/jobstreet';
import { coverLetterText } from '~/lib/cover-letter';
import { detectLanguage, resolveLanguage } from '~/lib/language';
import { validateCoverLetter, validateCv } from '~/lib/llm';
import { sampleProfile } from './sample-profile';
import { canonicalizeSkill, extractSkillCounts } from '~/lib/skills';
import { canonicalUrl, countWords, uniqueStrings } from '~/lib/util';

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
    });
    expect(text).toBe(
      'Dear Hiring Manager,\n\nFirst paragraph.\n\nSecond paragraph.\n\nSincerely,\nCandidate',
    );
    expect(countWords(text)).toBe(9);
  });
});

describe('LLM CV validation', () => {
  const profile = sampleProfile();
  const validCv = {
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
  };

  test('accepts valid CV output and canonicalizes skills', () => {
    const result = validateCv(validCv, profile, 'en');
    expect(result.errors).toEqual([]);
    expect(result.docs.skills).toEqual(['Go', 'Kubernetes']);
  });

  test('falls back to profile experience when the model returns none', () => {
    const profile = sampleProfile();
    const result = validateCv(
      {
        language: 'en' as const,
        headline: profile.headline,
        summary:
          'Backend engineer focused on reliable payment systems and distributed services.',
        experience: [],
        skills: ['Go'],
        matchedKeywords: [],
        gaps: [],
      },
      profile,
      'en',
    );
    expect(result.errors).toEqual([]);
    expect(result.docs.experience.length).toBe(profile.experience.length);
    expect(result.docs.warnings.join(' ')).toContain('fallback');
  });

  test('creates a factual fallback bullet when a profile role has no bullets', () => {
    const profile = sampleProfile();
    const role = profile.experience[0]!;
    profile.experience = [{ ...role, bullets: [] }];
    const result = validateCv(
      {
        ...validCv,
        language: 'en' as const,
        experience: [{ id: role.id, bullets: [] }],
      },
      profile,
      'en',
    );
    expect(result.errors).toEqual([]);
    expect(result.docs.experience[0]?.bullets).toEqual([
      `${role.title} at ${role.company} — ${role.tech.join(', ')}.`,
    ]);
  });

  test('rejects unknown experience ids, invented skills, and unknown years', () => {
    const result = validateCv(
      {
        ...validCv,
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

describe('LLM cover letter validation', () => {
  const profile = sampleProfile();
  const validLetter = {
    language: 'en' as const,
    greeting: 'Dear Hiring Manager,',
    paragraphs: [
      'I am interested in the backend role and bring five years of experience building payment systems.',
      'In my current role I led checkout orchestration and improved reliability for merchant transactions.',
      'Thank you for considering my application.',
    ],
    closing: 'Sincerely,\nDimas Prakoso',
  };

  test('accepts a valid cover letter and builds full text', () => {
    const result = validateCoverLetter(validLetter, profile, 'en');
    expect(result.errors).toEqual([]);
    expect(result.docs.fullText).toContain('Dear Hiring Manager,');
    expect(result.docs.fullText).toContain('Dimas Prakoso');
  });

  test('rejects wrong language and unknown years', () => {
    const result = validateCoverLetter(
      {
        ...validLetter,
        language: 'id',
        closing: 'Sincerely,\nDimas 2027',
      },
      profile,
      'en',
    );
    expect(result.errors.some((error) => error.includes('language'))).toBe(true);
    expect(result.errors.some((error) => error.includes('2027'))).toBe(true);
  });
});

describe('util', () => {
  test('canonicalizes URLs and deduplicates strings', () => {
    expect(
      canonicalUrl('https://example.com/job/1/?utm_source=x&jk=abc#apply'),
    ).toBe('https://example.com/job/1?jk=abc');
    expect(uniqueStrings([' Go ', 'go', 'TypeScript', ''])).toEqual(['Go', 'TypeScript']);
  });

  test('normalizes JobStreet job URLs across scans and detail pages', () => {
    expect(
      normalizeJobstreetUrl(
        'https://id.jobstreet.com/id/job/96123224/?type=standard&ref=search-standalone#sol=abc',
      ),
    ).toBe('https://id.jobstreet.com/id/job/96123224');
    expect(
      normalizeJobstreetUrl(
        'https://id.jobstreet.com/id/job/96123224/apply?sol=abc',
      ),
    ).toBe('https://id.jobstreet.com/id/job/96123224');
    expect(
      normalizeJobstreetUrl(
        'https://id.jobstreet.com/id/software-engineer-jobs?jobId=96460481&type=standard',
      ),
    ).toBe('https://id.jobstreet.com/id/job/96460481');
  });

  test('normalizes Indeed job URLs from detail links and split-view links', () => {
    expect(
      normalizeIndeedUrl(
        'https://id.indeed.com/viewjob?jk=42da94eec7d80f7d&from=hp&tk=abc',
      ),
    ).toBe('https://id.indeed.com/viewjob?jk=42da94eec7d80f7d');
    expect(
      normalizeIndeedUrl(
        'https://id.indeed.com/cmp/Example?fromjk=42da94eec7d80f7d&tk=abc',
      ),
    ).toBe('https://id.indeed.com/viewjob?jk=42da94eec7d80f7d');
  });
});
