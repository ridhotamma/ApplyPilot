import type { LlmProvider, Platform, Settings } from '~/lib/types';

export type SupportedPlatform = Exclude<Platform, 'generic'>;

export const PLATFORM_LABELS: Record<Platform, string> = {
  jobstreet: 'JobStreet',
  glints: 'Glints',
  linkedin: 'LinkedIn',
  kalibrr: 'Kalibrr',
  indeed: 'Indeed',
  generic: 'Generic',
};

export const PLATFORM_HOSTS: Record<SupportedPlatform, RegExp> = {
  jobstreet: /(^|\.)jobstreet\.(co\.id|com|com\.my|com\.sg)$/i,
  glints: /(^|\.)glints\.com$/i,
  linkedin: /(^|\.)linkedin\.com$/i,
  kalibrr: /(^|\.)kalibrr\.com$/i,
  indeed: /(^|\.)indeed\.com$/i,
};

export const PROVIDER_PRESETS: Record<
  LlmProvider,
  { label: string; baseUrl: string; model: string }
> = {
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4.1-mini',
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'google/gemini-2.5-flash',
  },
  gemini: {
    label: 'Google Gemini (compat)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-flash',
  },
  commandcode: {
    label: 'Command Code',
    baseUrl: 'https://api.commandcode.ai/provider/v1',
    model: 'deepseek/deepseek-v4.1-flash',
  },
  opencode: {
    label: 'OpenCode Go',
    baseUrl: 'https://opencode.ai/inference/go/openai/v1',
    model: 'deepseek-v4.1-flash',
  },
  custom: {
    label: 'Custom (OpenAI-compatible)',
    baseUrl: '',
    model: '',
  },
};

export const DEFAULT_SETTINGS: Settings = {
  llm: {
    provider: 'openrouter',
    model: PROVIDER_PRESETS.openrouter.model,
    baseUrl: PROVIDER_PRESETS.openrouter.baseUrl,
    sessionOnly: false,
  },
  languageMode: 'auto',
};

export const PDF_MARGIN_MM = 16;
export const PDF_MAX_IMPORT_BYTES = 15 * 1024 * 1024;
export const STORAGE_LIMITS = {
  documents: 200,
  diagnostics: 100,
} as const;

export function platformFromUrl(url: string): Platform {
  try {
    const parsed = new URL(url);
    for (const [platform, pattern] of Object.entries(PLATFORM_HOSTS)) {
      if (pattern.test(parsed.hostname)) {
        return platform as Platform;
      }
    }
  } catch {
    // Invalid URL falls through to generic.
  }
  return 'generic';
}

export function isSupportedPlatform(url: string): boolean {
  return platformFromUrl(url) !== 'generic';
}
