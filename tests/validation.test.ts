import { describe, expect, test } from 'bun:test';
import { sampleProfile } from './sample-profile';
import {
  hasValidationErrors,
  isValidHttpUrl,
  validateCertifications,
  validateCvFields,
  validateEducationItems,
  validateExperienceItems,
  validateLanguages,
  validateLetterFields,
  validateManualJob,
  validateProfile,
  validateProfileDetails,
  validateProfileLinks,
  validateProjectItems,
  validateSettings,
} from '~/lib/validation';
import { coverLetterText } from '~/lib/cover-letter';

describe('profile form validation', () => {
  test('accepts a complete valid profile', () => {
    expect(validateProfile(sampleProfile())).toEqual({});
  });

  test('validates required details and optional formats', () => {
    const profile = sampleProfile();
    profile.fullName = ' ';
    profile.email = 'not-an-email';
    profile.phone = 'abc';
    profile.links.linkedin = 'linkedin.com/in/me';
    profile.links.github = 'https://github.com/me';

    expect(validateProfileDetails(profile)).toEqual({
      fullName: 'Full name is required.',
      email: 'Enter a valid email address.',
      phone: 'Enter a valid phone number.',
      linkedin: 'Enter a full URL starting with http:// or https://.',
    });
  });

  test('validates experience entries and date ranges', () => {
    const errors = validateExperienceItems([
      {
        id: 'exp_1',
        company: '',
        title: '',
        start: '2022-13',
        end: '2021-01',
        bullets: [],
        tech: [],
      },
    ]);

    expect(errors['exp_1.company']).toBe('Company is required.');
    expect(errors['exp_1.title']).toBe('Job title is required.');
    expect(errors['exp_1.start']).toBe('Use YYYY-MM, for example 2022-03.');

    const range = validateExperienceItems([
      {
        id: 'exp_2',
        company: 'Acme',
        title: 'Engineer',
        start: '2022-03',
        end: '2021-01',
        bullets: [],
        tech: [],
      },
    ]);
    expect(range['exp_2.end']).toBe(
      'End date must be the same as or after the start date.',
    );
  });

  test('validates education, projects, certifications, and languages', () => {
    expect(
      validateEducationItems([
        {
          id: 'edu_1',
          school: '',
          degree: '',
          start: '20',
          end: '2024-99',
        },
      ]),
    ).toEqual({
      'edu_1.school': 'School is required.',
      'edu_1.degree': 'Degree is required.',
      'edu_1.start': 'Use YYYY or YYYY-MM, for example 2015-08.',
      'edu_1.end': 'Use YYYY or YYYY-MM, for example 2015-08.',
    });

    expect(
      validateProjectItems([
        {
          id: 'proj_1',
          name: '',
          description: '',
          bullets: [],
          link: 'ftp://example.com',
          tech: [],
        },
      ]),
    ).toEqual({
      'proj_1.name': 'Project name is required.',
      'proj_1.link': 'Enter a full URL starting with http:// or https://.',
    });

    expect(
      validateCertifications([
        { id: 'cert_1', name: '', year: '24', url: 'nope' },
      ]),
    ).toEqual({
      'cert_1.name': 'Certification name is required.',
      'cert_1.year': 'Use a 4-digit year, for example 2024.',
      'cert_1.url': 'Enter a full URL starting with http:// or https://.',
    });

    expect(
      validateLanguages([
        { name: '', level: '' },
        { name: 'Indonesian', level: 'Native' },
      ]),
    ).toEqual({
      'language.0.name': 'Language is required.',
      'language.0.level': 'Level is required.',
    });
  });

  test('validates profile link input tokens', () => {
    expect(validateProfileLinks('')).toBe('Add at least one profile link.');
    expect(validateProfileLinks('https://linkedin.com/in/me')).toBeUndefined();
    expect(validateProfileLinks('linkedin.com/in/me\nhttps://github.com/me')).toBeUndefined();
    expect(validateProfileLinks('not-a-link')).toBe(
      '“not-a-link” is not a valid URL.',
    );
  });
});

describe('settings and document form validation', () => {
  test('validates settings fields and API key requirement', () => {
    const settings = {
      llm: {
        provider: 'custom' as const,
        model: ' ',
        baseUrl: 'not-a-url',
      },
      languageMode: 'auto' as const,
    };
    expect(validateSettings(settings, '', false)).toEqual({
      model: 'Model is required.',
      baseUrl: 'Enter a valid URL starting with http:// or https://.',
      apiKey: 'API key is required.',
    });
    expect(validateSettings(settings, '', true).apiKey).toBeUndefined();
  });

  test('validates manual capture fields', () => {
    expect(
      validateManualJob({ title: 'A', company: '', description: 'Too short' }),
    ).toEqual({
      title: 'Enter a job title (at least 2 characters).',
      description: 'Add at least 80 characters so the model has enough job context.',
    });
    expect(
      validateManualJob({
        title: 'Backend Engineer',
        company: '',
        description: 'x'.repeat(80),
      }),
    ).toEqual({});
  });

  test('validates CV and cover letter fields', () => {
    expect(
      validateCvFields({
        language: 'en',
        headline: '',
        summary: '',
        experience: [],
        skills: [],
        matchedKeywords: [],
        gaps: [],
        warnings: [],
        edited: false,
        updatedAt: 0,
      }),
    ).toEqual({
      headline: 'Headline is required.',
      summary: 'Summary is required.',
    });

    const content = {
      greeting: '',
      paragraphs: ['First paragraph.', ' '],
      closing: '',
    };
    expect(
      validateLetterFields({
        ...content,
        language: 'en',
        fullText: coverLetterText(content),
        warnings: [],
        edited: false,
        updatedAt: 0,
      }),
    ).toEqual({
      greeting: 'Greeting is required.',
      'paragraph.1': 'Paragraph cannot be empty.',
      closing: 'Closing is required.',
    });
  });

  test('detects validation errors helpers', () => {
    expect(hasValidationErrors({})).toBe(false);
    expect(hasValidationErrors({ email: 'Error' })).toBe(true);
    expect(isValidHttpUrl('https://example.com/path')).toBe(true);
    expect(isValidHttpUrl('example.com')).toBe(false);
  });
});
