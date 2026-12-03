import { PROVIDER_PRESETS } from './constants';
import { resolveLanguage } from './language';
import type {
  ChatMessage,
  GeneratedDocs,
  Job,
  Language,
  ParsedCv,
  Profile,
  Settings,
} from './types';
import {
  buildCvParsePrompt,
  buildGenerationPrompt,
  buildRepairMessages,
  extractJson,
} from './prompts';
import {
  GeneratedSchema,
  ParsedCvSchema,
  type GeneratedSchemaType,
} from './schema';
import { emptyProfile } from './profile';
import { canonicalizeSkill } from './scoring';
import { getApiKey, getSettings, logDiagnostic } from './storage';
import { truncate, uid } from './util';

export type LlmErrorCode =
  | 'no_key'
  | 'auth'
  | 'rate_limit'
  | 'network'
  | 'bad_response'
  | 'validation'
  | 'config';

export class LlmError extends Error {
  code: LlmErrorCode;
  status?: number;
  details?: string;

  constructor(
    code: LlmErrorCode,
    message: string,
    options: { status?: number; details?: string } = {},
  ) {
    super(message);
    this.name = 'LlmError';
    this.code = code;
    this.status = options.status;
    this.details = options.details;
  }
}

interface ChatOptions {
  json?: boolean;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

function resolveEndpoint(settings: Settings): {
  url: string;
  model: string;
} {
  const preset = PROVIDER_PRESETS[settings.llm.provider];
  const baseUrl = (settings.llm.baseUrl || preset.baseUrl).trim().replace(/\/+$/, '');
  const model = (settings.llm.model || preset.model).trim();

  if (!baseUrl) {
    throw new LlmError('config', 'Add a base URL for your custom provider in Settings.');
  }
  if (!model) {
    throw new LlmError('config', 'Add a model name in Settings.');
  }

  const url = baseUrl.endsWith('/chat/completions')
    ? baseUrl
    : `${baseUrl}/chat/completions`;

  return { url, model };
}

export function currentModelLabel(settings: Settings): string {
  const preset = PROVIDER_PRESETS[settings.llm.provider];
  return settings.llm.model || preset.model || 'unknown model';
}

async function requestCompletion(
  messages: ChatMessage[],
  settings: Settings,
  options: ChatOptions,
  override?: Record<string, unknown>,
): Promise<{ content: string; model: string }> {
  const { url, model } = resolveEndpoint(settings);
  const apiKey = await getApiKey(settings);
  if (!apiKey) {
    throw new LlmError(
      'no_key',
      'No model key saved. Add one in Settings, then try again.',
    );
  }

  const body: Record<string, unknown> = {
    model,
    messages,
    temperature: options.temperature ?? 0.3,
    max_tokens: options.maxTokens ?? 2000,
    ...(options.json ? { response_format: { type: 'json_object' } } : {}),
    ...override,
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
  if (settings.llm.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://applypilot.local';
    headers['X-Title'] = 'ApplyPilot';
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? 90_000,
  );

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new LlmError(
        'network',
        'The model took too long to respond (90 seconds). Try again or pick a faster model.',
      );
    }
    throw new LlmError(
      'network',
      'Could not reach the model provider. Check your connection, base URL, and host permission.',
      { details: error instanceof Error ? error.message : String(error) },
    );
  } finally {
    clearTimeout(timeout);
  }

  const text = await response.text();

  if (!response.ok) {
    const status = response.status;
    let apiMessage = text;
    try {
      const parsed = JSON.parse(text) as {
        error?: { message?: string } | string;
        message?: string;
      };
      apiMessage =
        typeof parsed.error === 'string'
          ? parsed.error
          : parsed.error?.message ?? parsed.message ?? text;
    } catch {
      // Keep the raw body.
    }
    const details = truncate(apiMessage, 500);

    if (status === 401 || status === 403) {
      throw new LlmError(
        'auth',
        `The provider rejected your API key (${status}). Check the key and provider in Settings.`,
        { status, details },
      );
    }
    if (status === 429) {
      const retryAfter = response.headers.get('retry-after');
      throw new LlmError(
        'rate_limit',
        `Rate limited by the provider (429). ${
          retryAfter ? `Retry after ${retryAfter}s. ` : ''
        }Wait a moment and try again.`,
        { status, details },
      );
    }
    if (status === 404) {
      throw new LlmError(
        'config',
        'Model or endpoint not found (404). Check the model id and base URL in Settings.',
        { status, details },
      );
    }
    if (status === 400) {
      if (
        /insufficient credits|purchase more credits|credit balance|billing|payment required|quota exceeded/i.test(
          details,
        )
      ) {
        throw new LlmError(
          'config',
          'The provider account has insufficient credits. Add credits with the provider, then test the connection again.',
          { status, details },
        );
      }
      throw new LlmError(
        'bad_response',
        `The provider rejected the request (400). ${truncate(details, 240)}`,
        { status, details },
      );
    }
    throw new LlmError(
      'network',
      `The provider returned ${status}. ${truncate(details, 200)}`,
      { status, details },
    );
  }

  let payload: {
    choices?: {
      message?: { content?: string | { type?: string; text?: string }[] };
      text?: string;
      finish_reason?: string;
    }[];
  };
  try {
    payload = JSON.parse(text) as typeof payload;
  } catch {
    throw new LlmError('bad_response', 'The provider returned a non-JSON response.', {
      details: truncate(text, 300),
    });
  }

  const choice = payload.choices?.[0];
  const rawContent = choice?.message?.content ?? choice?.text;
  let content = '';
  if (typeof rawContent === 'string') content = rawContent;
  else if (Array.isArray(rawContent)) {
    content = rawContent.map((part) => part?.text ?? '').join('');
  }

  if (!content.trim()) {
    throw new LlmError('bad_response', 'The provider returned an empty message.', {
      details: truncate(text, 300),
    });
  }

  if (choice?.finish_reason === 'length') {
    throw new LlmError(
      'bad_response',
      'The model ran out of output tokens before it finished. Try again or switch models.',
      { details: truncate(content, 300) },
    );
  }

  return { content, model };
}

async function chat(
  messages: ChatMessage[],
  settings: Settings,
  options: ChatOptions = {},
): Promise<string> {
  try {
    const result = await requestCompletion(messages, settings, options);
    return result.content;
  } catch (error) {
    if (error instanceof LlmError && error.status === 400) {
      const details = (error.details ?? '').toLowerCase();
      if (options.json && details.includes('response_format')) {
        const result = await requestCompletion(messages, settings, options, {
          response_format: undefined,
        });
        return result.content;
      }
      if (details.includes('temperature') || details.includes('max_tokens')) {
        const result = await requestCompletion(messages, settings, options, {
          temperature: undefined,
          max_tokens: undefined,
        });
        return result.content;
      }
    }
    throw error;
  }
}

function parseJsonObject(raw: string): unknown {
  try {
    return extractJson(raw);
  } catch (error) {
    throw new LlmError(
      'bad_response',
      'The model returned invalid JSON. Try again or switch models.',
      { details: error instanceof Error ? error.message : String(error) },
    );
  }
}

function normalizeBullet(value: string): string {
  return value
    .replace(/^[\s•●▪◦*\-–—]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function countWords(value: string): number {
  return value.split(/\s+/).filter(Boolean).length;
}

function uniqueStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const clean = value.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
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

  const allowedSkills = new Set<string>();
  for (const skill of profile.skills) allowedSkills.add(canonicalizeSkill(skill));
  for (const exp of profile.experience) {
    for (const tech of exp.tech) allowedSkills.add(canonicalizeSkill(tech));
  }
  for (const project of profile.projects) {
    for (const tech of project.tech) allowedSkills.add(canonicalizeSkill(tech));
  }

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
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (paragraphs.length < 2) {
    errors.push('Cover letter needs at least two paragraphs.');
  }

  const fullText = [
    parsed.coverLetter.greeting.trim(),
    ...paragraphs,
    parsed.coverLetter.closing.trim(),
  ]
    .filter(Boolean)
    .join('\n\n');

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

export interface GenerateResult {
  docs: GeneratedDocs;
  model: string;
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
      `The model returned JSON that does not match the schema: ${parsed.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ')}`,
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
      `Could not read the parsed CV: ${parsed.error.issues
        .slice(0, 3)
        .map((issue) => issue.message)
        .join('; ')}`,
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

export interface TestResult {
  model: string;
  latencyMs: number;
  sample: string;
}

export async function testConnection(): Promise<TestResult> {
  const settings = await getSettings();
  const started = Date.now();
  const sample = await chat(
    [
      { role: 'system', content: 'You are a connection test. Reply with JSON only.' },
      {
        role: 'user',
        content: 'Return exactly this JSON object: {"ok":true,"service":"applypilot"}',
      },
    ],
    settings,
    { json: true, maxTokens: 40, temperature: 0, timeoutMs: 30_000 },
  );

  return {
    model: currentModelLabel(settings),
    latencyMs: Date.now() - started,
    sample: truncate(sample, 120),
  };
}

export async function rawChat(
  messages: ChatMessage[],
  json = false,
): Promise<string> {
  const settings = await getSettings();
  return chat(messages, settings, { json, maxTokens: 2000, temperature: 0.3 });
}
