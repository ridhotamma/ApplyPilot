import { coverLetterText } from '~/lib/cover-letter';
import { resolveLanguage } from '~/lib/language';
import type {
  CvDocument,
  GeneratedCoverLetter,
  GeneratedCv,
  Job,
  Language,
  ParsedCv,
  Profile,
  Settings,
} from '~/lib/types';
import { emptyProfile } from '~/lib/profile';
import { canonicalizeSkill, profileSkillSet } from '~/lib/skills';
import { getSettings, logDiagnostic } from '~/lib/storage';
import { countWords, truncate, uid, uniqueStrings } from '~/lib/util';
import {
  LlmError,
  chat,
  currentModelLabel,
  parseJsonObject,
} from '~/lib/llm/client';
import {
  buildCoverLetterPrompt,
  buildCoverLetterRepairMessages,
  buildCvPrompt,
  buildCvRepairMessages,
  buildProfileParsePrompt,
} from '~/lib/llm/prompts';
import {
  CvSchema,
  GeneratedCoverLetterSchema,
  ParsedCvSchema,
  type CvSchemaType,
  type GeneratedCoverLetterSchemaType,
} from '~/lib/llm/schema';

function normalizeBullet(value: string): string {
  return value
    .replace(/^[\s•●▪◦*\-–—]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface CvValidationResult {
  docs: GeneratedCv;
  errors: string[];
  warnings: string[];
}

export interface CoverLetterValidationResult {
  docs: GeneratedCoverLetter;
  errors: string[];
  warnings: string[];
}

function profileYears(profile: Profile): Set<string> {
  const allowedYears = new Set<string>();
  for (const match of JSON.stringify(profile).matchAll(/\b(19|20)\d{2}\b/g)) {
    if (match[0]) allowedYears.add(match[0]);
  }
  allowedYears.add(String(new Date().getFullYear()));
  return allowedYears;
}

function unknownYearsIn(text: string, allowedYears: Set<string>): string[] {
  const unknown = new Set<string>();
  for (const match of text.matchAll(/\b(19|20)\d{2}\b/g)) {
    const year = match[0];
    if (year && !allowedYears.has(year)) unknown.add(year);
  }
  return [...unknown];
}

function roleFallbackBullet(source: Profile['experience'][number]): string {
  const role = [source.title.trim(), source.company.trim()]
    .filter(Boolean)
    .join(' at ');
  const tech = source.tech.map((item) => item.trim()).filter(Boolean);
  return `${role || 'Experience'}${tech.length > 0 ? ` — ${tech.join(', ')}` : ''}.`;
}

function schemaIssueMessage(
  issues: { path: PropertyKey[]; message: string }[],
  includePath: boolean,
): string {
  return issues
    .slice(0, 3)
    .map((issue) =>
      includePath && issue.path.length > 0
        ? `${issue.path.map(String).join('.')}: ${issue.message}`
        : issue.message,
    )
    .join('; ');
}

export function validateCv(
  parsed: CvSchemaType,
  profile: Profile,
  requestedLanguage: Language,
): CvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (parsed.language !== requestedLanguage) {
    errors.push(
      `Output language was "${parsed.language}" but "${requestedLanguage}" was requested.`,
    );
  }

  const profileById = new Map(profile.experience.map((exp) => [exp.id, exp]));
  const seenIds = new Set<string>();
  const experience: { id: string; bullets: string[] }[] = [];

  for (const item of parsed.experience) {
    const source = profileById.get(item.id);
    if (!source) {
      errors.push(`Unknown experience id "${item.id}".`);
      continue;
    }
    if (seenIds.has(item.id)) {
      errors.push(`Experience id "${item.id}" appeared more than once.`);
      continue;
    }
    seenIds.add(item.id);

    const sourceBullets = uniqueStrings(
      source.bullets.map(normalizeBullet),
    ).slice(0, 6);
    if (sourceBullets.length === 0) {
      experience.push({
        id: item.id,
        bullets: [roleFallbackBullet(source)],
      });
      continue;
    }

    const bullets = uniqueStrings(item.bullets.map(normalizeBullet)).slice(0, 6);
    if (bullets.length === 0) {
      errors.push(`Role "${source.title}" has no bullets.`);
      continue;
    }
    if (bullets.length > sourceBullets.length) {
      errors.push(
        `Role "${source.title}" has ${bullets.length} bullets but the profile only has ${sourceBullets.length}.`,
      );
      continue;
    }
    experience.push({ id: item.id, bullets });
  }

  if (profile.experience.length > 0 && experience.length === 0) {
    if (parsed.experience.length === 0) {
      for (const source of profile.experience.slice(0, 6)) {
        const sourceBullets = uniqueStrings(
          source.bullets.map(normalizeBullet),
        ).slice(0, 6);
        experience.push({
          id: source.id,
          bullets:
            sourceBullets.length > 0
              ? sourceBullets
              : [roleFallbackBullet(source)],
        });
      }
      warnings.push(
        'The model returned no experience entries; used profile experience as a fallback.',
      );
    } else {
      errors.push('No valid experience entries were returned.');
    }
  }

  const allowedSkills = profileSkillSet(profile);
  const skills: string[] = [];
  for (const rawSkill of parsed.skills) {
    const canonical = canonicalizeSkill(rawSkill);
    if (allowedSkills.has(canonical)) {
      if (!skills.includes(canonical)) skills.push(canonical);
    } else {
      warnings.push(`Removed skill not present in profile: ${rawSkill}`);
    }
  }
  if (skills.length === 0 && profile.skills.length > 0) {
    skills.push(...profile.skills.slice(0, 12));
    warnings.push('The model returned no valid skills; used the profile skill list instead.');
  }

  const allowedYears = profileYears(profile);
  const generatedText = [
    parsed.headline,
    parsed.summary,
    ...experience.flatMap((item) => item.bullets),
  ].join('\n');
  const unknownYears = unknownYearsIn(generatedText, allowedYears);
  if (unknownYears.length > 0) {
    errors.push(
      `Generated text contains a year not found in the profile: ${unknownYears.join(', ')}.`,
    );
  }

  return {
    docs: {
      language: parsed.language,
      headline: parsed.headline.trim(),
      summary: parsed.summary.trim(),
      experience,
      skills,
      matchedKeywords: uniqueStrings(parsed.matchedKeywords).slice(0, 20),
      gaps: uniqueStrings(parsed.gaps).slice(0, 15),
      warnings: uniqueStrings(warnings),
    },
    errors,
    warnings,
  };
}

export function validateCoverLetter(
  parsed: GeneratedCoverLetterSchemaType,
  profile: Profile,
  requestedLanguage: Language,
): CoverLetterValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (parsed.language !== requestedLanguage) {
    errors.push(
      `Output language was "${parsed.language}" but "${requestedLanguage}" was requested.`,
    );
  }

  const paragraphs = parsed.paragraphs
    .map((paragraph) => normalizeBullet(paragraph))
    .filter(Boolean);
  if (paragraphs.length < 2) {
    errors.push('Cover letter needs at least two paragraphs.');
  }

  const base = {
    greeting: parsed.greeting.trim(),
    paragraphs,
    closing: parsed.closing.trim(),
  };
  const fullText = coverLetterText(base);
  const words = countWords(fullText);
  const minWords = requestedLanguage === 'id' ? 130 : 150;
  const maxWords = requestedLanguage === 'id' ? 340 : 380;
  if (words < minWords || words > maxWords) {
    warnings.push(
      `Cover letter is ${words} words (target ${requestedLanguage === 'id' ? '150–280' : '180–320'}).`,
    );
  }

  const unknownYears = unknownYearsIn(
    [base.greeting, ...paragraphs, base.closing].join('\n'),
    profileYears(profile),
  );
  if (unknownYears.length > 0) {
    errors.push(
      `Generated cover letter contains a year not found in the profile: ${unknownYears.join(', ')}.`,
    );
  }

  return {
    docs: {
      language: parsed.language,
      ...base,
      fullText,
      warnings: uniqueStrings(warnings),
    },
    errors,
    warnings,
  };
}

export async function generateCv(
  profile: Profile,
  job: Job,
  languageMode: Settings['languageMode'],
): Promise<{ cv: GeneratedCv; model: string }> {
  if (!job.description || job.description.trim().length < 80) {
    throw new LlmError(
      'config',
      'This job has too little description to tailor against. Open the full job page and capture it again.',
    );
  }

  const settings = await getSettings();
  const language = resolveLanguage(job.description, languageMode);
  const messages = buildCvPrompt(profile, job, language);

  let raw = await chat(messages, settings, {
    json: true,
    maxTokens: 8192,
    temperature: 0.35,
    timeoutMs: 150_000,
  });

  let parsedValue = parseJsonObject(raw);
  let parsed = CvSchema.safeParse(parsedValue);
  let validation: CvValidationResult | null = parsed.success
    ? validateCv(parsed.data, profile, language)
    : null;
  let errors = parsed.success
    ? validation?.errors ?? []
    : [
        `JSON schema mismatch: ${schemaIssueMessage(parsed.error.issues, true)}`,
      ];

  if (!parsed.success || errors.length > 0) {
    raw = await chat(
      buildCvRepairMessages(profile, job, language, raw, errors),
      settings,
      {
        json: true,
        maxTokens: 8192,
        temperature: 0.2,
        timeoutMs: 120_000,
      },
    );
    parsedValue = parseJsonObject(raw);
    parsed = CvSchema.safeParse(parsedValue);
    if (!parsed.success) {
      throw new LlmError(
        'validation',
        `The model could not produce a valid, factual CV after a repair attempt: ${schemaIssueMessage(parsed.error.issues, true)}`,
        { details: truncate(raw, 800) },
      );
    }
    validation = validateCv(parsed.data, profile, language);
    if (validation.errors.length > 0) {
      throw new LlmError(
        'validation',
        `Fact check failed: ${validation.errors.join(' | ')}`,
        { details: truncate(raw, 800) },
      );
    }
  }

  const cv: GeneratedCv = {
    ...validation!.docs,
    warnings: uniqueStrings([
      ...validation!.docs.warnings,
      ...validation!.warnings,
    ]),
  };

  if (cv.warnings.length > 0) {
    await logDiagnostic(
      'llm',
      `CV generation warnings: ${cv.warnings.join(' | ')}`,
      'warn',
    );
  }

  return { cv, model: currentModelLabel(settings) };
}

export async function generateCoverLetter(
  profile: Profile,
  job: Job,
  languageMode: Settings['languageMode'],
  cv?: Pick<CvDocument, 'headline' | 'summary' | 'language'>,
): Promise<{ coverLetter: GeneratedCoverLetter; model: string }> {
  if (!job.description || job.description.trim().length < 80) {
    throw new LlmError(
      'config',
      'This job has too little description to tailor against. Open the full job page and capture it again.',
    );
  }

  const settings = await getSettings();
  const language = resolveLanguage(job.description, languageMode);
  const messages = buildCoverLetterPrompt(profile, job, language, cv);

  let raw = await chat(messages, settings, {
    json: true,
    maxTokens: 4096,
    temperature: 0.4,
    timeoutMs: 120_000,
  });

  let parsedValue = parseJsonObject(raw);
  let parsed = GeneratedCoverLetterSchema.safeParse(parsedValue);
  let validation: CoverLetterValidationResult | null = parsed.success
    ? validateCoverLetter(parsed.data, profile, language)
    : null;
  let errors = parsed.success
    ? validation?.errors ?? []
    : [
        `JSON schema mismatch: ${schemaIssueMessage(parsed.error.issues, true)}`,
      ];

  if (!parsed.success || errors.length > 0) {
    raw = await chat(
      buildCoverLetterRepairMessages(profile, job, language, raw, errors, cv),
      settings,
      {
        json: true,
        maxTokens: 4096,
        temperature: 0.25,
        timeoutMs: 100_000,
      },
    );
    parsedValue = parseJsonObject(raw);
    parsed = GeneratedCoverLetterSchema.safeParse(parsedValue);
    if (!parsed.success) {
      throw new LlmError(
        'validation',
        `The model could not produce a valid cover letter after a repair attempt: ${schemaIssueMessage(parsed.error.issues, true)}`,
        { details: truncate(raw, 800) },
      );
    }
    validation = validateCoverLetter(parsed.data, profile, language);
    if (validation.errors.length > 0) {
      throw new LlmError(
        'validation',
        `Cover letter fact check failed: ${validation.errors.join(' | ')}`,
        { details: truncate(raw, 800) },
      );
    }
  }

  const coverLetter: GeneratedCoverLetter = {
    ...validation!.docs,
    warnings: uniqueStrings([
      ...validation!.docs.warnings,
      ...validation!.warnings,
    ]),
  };

  if (coverLetter.warnings.length > 0) {
    await logDiagnostic(
      'llm',
      `Cover letter generation warnings: ${coverLetter.warnings.join(' | ')}`,
      'warn',
    );
  }

  return { coverLetter, model: currentModelLabel(settings) };
}

export async function parseCvText(
  text: string,
  source: 'cv' | 'links' = 'cv',
): Promise<ParsedCv> {
  const settings = await getSettings();
  const raw = await chat(buildProfileParsePrompt(text, source), settings, {
    json: true,
    maxTokens: 8192,
    temperature: 0.1,
    timeoutMs: 150_000,
  });

  const value = parseJsonObject(raw);
  const parsed = ParsedCvSchema.safeParse(value);
  if (!parsed.success) {
    throw new LlmError(
      'bad_response',
      `Could not read the parsed CV: ${schemaIssueMessage(parsed.error.issues, false)}`,
      { details: truncate(raw, 600) },
    );
  }

  return {
    ...parsed.data,
    links: { ...parsed.data.links },
    languages: parsed.data.languages.map((language) => ({ ...language })),
    experience: parsed.data.experience.map((exp) => ({ ...exp })),
    education: parsed.data.education.map((edu) => ({ ...edu })),
    projects: parsed.data.projects.map((project) => ({ ...project })),
    certifications: parsed.data.certifications.map((cert) => ({ ...cert })),
  };
}

export function parsedCvToProfile(parsed: ParsedCv): Profile {
  const base = emptyProfile();
  return {
    ...base,
    fullName: parsed.fullName,
    headline: parsed.headline,
    email: parsed.email,
    phone: parsed.phone,
    location: parsed.location,
    links: {
      linkedin: parsed.links.linkedin ?? '',
      github: parsed.links.github ?? '',
      portfolio: parsed.links.portfolio ?? '',
    },
    summary: parsed.summary,
    skills: uniqueStrings(parsed.skills),
    languages: parsed.languages.filter((language) => language.name.trim()),
    experience: parsed.experience
      .filter((exp) => exp.company.trim() || exp.title.trim())
      .map((exp) => ({
        ...exp,
        id: uid('exp'),
        bullets: exp.bullets.map(normalizeBullet).filter(Boolean),
        tech: uniqueStrings(exp.tech),
      })),
    education: parsed.education
      .filter((edu) => edu.school.trim() || edu.degree.trim())
      .map((edu) => ({ ...edu, id: uid('edu') })),
    projects: parsed.projects
      .filter((project) => project.name.trim())
      .map((project) => ({
        ...project,
        id: uid('proj'),
        bullets: project.bullets.map(normalizeBullet).filter(Boolean),
        tech: uniqueStrings(project.tech),
      })),
    certifications: parsed.certifications
      .filter((cert) => cert.name.trim())
      .map((cert) => ({ ...cert, id: uid('cert') })),
    updatedAt: Date.now(),
  };
}
