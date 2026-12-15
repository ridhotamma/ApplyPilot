import { coverLetterText } from '~/lib/cover-letter';
import { resolveLanguage } from '~/lib/language';
import type { GenerateResult } from '~/lib/messages';
import { emptyProfile } from '~/lib/profile';
import { canonicalizeSkill, profileSkillSet } from '~/lib/skills';
import { getSettings, logDiagnostic } from '~/lib/storage';
import type {
  GeneratedDocs,
  Job,
  Language,
  ParsedCv,
  Profile,
  Settings,
} from '~/lib/types';
import { countWords, truncate, uid, uniqueStrings } from '~/lib/util';
import {
  LlmError,
  chat,
  currentModelLabel,
  parseJsonObject,
} from '~/lib/llm/client';
import {
  buildCvParsePrompt,
  buildGenerationPrompt,
  buildRepairMessages,
} from '~/lib/llm/prompts';
import {
  GeneratedSchema,
  ParsedCvSchema,
  type GeneratedSchemaType,
} from '~/lib/llm/schema';

function normalizeBullet(value: string): string {
  return value
    .replace(/^[\s•●▪◦*\-–—]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ValidationResult {
  docs: GeneratedDocs;
  errors: string[];
  warnings: string[];
}

export function validateGenerated(
  parsed: GeneratedSchemaType,
  profile: Profile,
  requestedLanguage: Language,
): ValidationResult {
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

    const bullets = uniqueStrings(item.bullets.map(normalizeBullet)).slice(0, 6);
    if (bullets.length === 0) {
      errors.push(`Role "${source.title}" has no bullets.`);
      continue;
    }
    if (source.bullets.length > 0 && bullets.length > source.bullets.length) {
      errors.push(
        `Role "${source.title}" has ${bullets.length} bullets but the profile only has ${source.bullets.length}.`,
      );
      continue;
    }
    experience.push({ id: item.id, bullets });
  }

  if (profile.experience.length > 0 && experience.length === 0) {
    errors.push('No valid experience entries were returned.');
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

  const paragraphs = parsed.coverLetter.paragraphs
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (paragraphs.length < 2) {
    errors.push('Cover letter needs at least two paragraphs.');
  }

  const fullText = coverLetterText({
    greeting: parsed.coverLetter.greeting,
    paragraphs,
    closing: parsed.coverLetter.closing,
    fullText: '',
  });

  const words = countWords(fullText);
  const minWords = requestedLanguage === 'id' ? 130 : 150;
  const maxWords = requestedLanguage === 'id' ? 340 : 380;
  if (words < minWords || words > maxWords) {
    warnings.push(
      `Cover letter is ${words} words (target ${requestedLanguage === 'id' ? '150–280' : '180–320'}).`,
    );
  }

  const allowedYears = new Set<string>();
  for (const match of JSON.stringify(profile).matchAll(/\b(19|20)\d{2}\b/g)) {
    if (match[0]) allowedYears.add(match[0]);
  }
  allowedYears.add(String(new Date().getFullYear()));

  const generatedText = [
    parsed.headline,
    parsed.summary,
    ...experience.flatMap((item) => item.bullets),
    parsed.coverLetter.greeting,
    ...paragraphs,
    parsed.coverLetter.closing,
  ].join('\n');

  const unknownYears = new Set<string>();
  for (const match of generatedText.matchAll(/\b(19|20)\d{2}\b/g)) {
    const year = match[0];
    if (year && !allowedYears.has(year)) unknownYears.add(year);
  }
  if (unknownYears.size > 0) {
    errors.push(
      `Generated text contains a year not found in the profile: ${[...unknownYears].join(', ')}.`,
    );
  }

  const docs: GeneratedDocs = {
    language: parsed.language,
    headline: parsed.headline.trim(),
    summary: parsed.summary.trim(),
    experience,
    skills,
    matchedKeywords: uniqueStrings(parsed.matchedKeywords).slice(0, 20),
    gaps: uniqueStrings(parsed.gaps).slice(0, 15),
    coverLetter: {
      greeting: parsed.coverLetter.greeting.trim(),
      paragraphs,
      closing: parsed.coverLetter.closing.trim(),
      fullText,
    },
    warnings: uniqueStrings(warnings),
  };

  return { docs, errors, warnings };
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

export async function generateDocs(
  profile: Profile,
  job: Job,
  languageMode: Settings['languageMode'],
): Promise<GenerateResult> {
  if (!job.description || job.description.trim().length < 80) {
    throw new LlmError(
      'config',
      'This job has too little description to tailor against. Open the full job page and capture it again.',
    );
  }

  const settings = await getSettings();
  const language = resolveLanguage(job.description, languageMode);
  const messages = buildGenerationPrompt(profile, job, language);

  let raw = await chat(messages, settings, {
    json: true,
    maxTokens: 4096,
    temperature: 0.35,
    timeoutMs: 150_000,
  });

  let parsedValue = parseJsonObject(raw);
  let parsed = GeneratedSchema.safeParse(parsedValue);
  if (!parsed.success) {
    throw new LlmError(
      'bad_response',
      `The model returned JSON that does not match the schema: ${schemaIssueMessage(
        parsed.error.issues,
        true,
      )}`,
      { details: truncate(raw, 800) },
    );
  }

  let validation = validateGenerated(parsed.data, profile, language);

  if (validation.errors.length > 0) {
    const repairMessages = buildRepairMessages(
      profile,
      job,
      language,
      raw,
      validation.errors,
    );
    raw = await chat(repairMessages, settings, {
      json: true,
      maxTokens: 4096,
      temperature: 0.2,
      timeoutMs: 120_000,
    });
    parsedValue = parseJsonObject(raw);
    parsed = GeneratedSchema.safeParse(parsedValue);
    if (!parsed.success) {
      throw new LlmError(
        'validation',
        'The model could not produce a valid, factual CV after a repair attempt.',
        { details: truncate(raw, 800) },
      );
    }
    validation = validateGenerated(parsed.data, profile, language);
  }

  if (validation.errors.length > 0) {
    throw new LlmError(
      'validation',
      `Fact check failed: ${validation.errors.join(' | ')}`,
      { details: truncate(raw, 800) },
    );
  }

  if (validation.warnings.length > 0) {
    await logDiagnostic(
      'llm',
      `Generation warnings: ${validation.warnings.join(' | ')}`,
      'warn',
    );
  }

  return {
    docs: {
      ...validation.docs,
      warnings: uniqueStrings([...validation.docs.warnings, ...validation.warnings]),
    },
    model: currentModelLabel(settings),
  };
}

export async function parseCvText(text: string): Promise<ParsedCv> {
  const settings = await getSettings();
  const raw = await chat(buildCvParsePrompt(text), settings, {
    json: true,
    maxTokens: 4096,
    temperature: 0.1,
    timeoutMs: 120_000,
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
