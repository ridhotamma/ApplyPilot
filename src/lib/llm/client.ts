import { PROVIDER_PRESETS } from '~/lib/constants';
import type { TestResult } from '~/lib/messages';
import { getApiKey, getSettings } from '~/lib/storage';
import type { ChatMessage, Settings } from '~/lib/types';
import { truncate } from '~/lib/util';
import { extractJson } from '~/lib/llm/prompts';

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
  apiKey?: string;
}

const opencodeSessionId = `applypilot-${crypto.randomUUID()}`;

function isOpencodeEndpoint(settings: Settings, url: string): boolean {
  if (settings.llm.provider === 'opencode') return true;
  try {
    return new URL(url).hostname === 'opencode.ai';
  } catch {
    return false;
  }
}

function resolveEndpoint(settings: Settings): { url: string; model: string } {
  const preset = PROVIDER_PRESETS[settings.llm.provider];
  const baseUrl = (settings.llm.baseUrl || preset.baseUrl).trim().replace(/\/+$/, '');
  const model = (settings.llm.model || preset.model).trim();

  if (!baseUrl) {
    throw new LlmError('config', 'Set a base URL in Settings.');
  }
  if (!model) {
    throw new LlmError('config', 'Set a model in Settings.');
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

interface CompletionInput {
  messages: ChatMessage[];
  settings: Settings;
  options: ChatOptions;
  override?: Record<string, unknown>;
}

async function requestCompletion({
  messages,
  settings,
  options,
  override,
}: CompletionInput): Promise<{ content: string; model: string }> {
  const { url, model } = resolveEndpoint(settings);
  const apiKey = options.apiKey ?? (await getApiKey());
  if (!apiKey) {
    throw new LlmError('no_key', 'Add a model key in Settings.');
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
  if (isOpencodeEndpoint(settings, url)) {
    headers['x-opencode-session'] = opencodeSessionId;
  }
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
      throw new LlmError('network', 'Model timed out. Try again.');
    }
    throw new LlmError('network', 'Could not reach the model provider.', {
      details: error instanceof Error ? error.message : String(error),
    });
  } finally {
    clearTimeout(timeout);
  }

  const text = await response.text();
  if (!response.ok) {
    throw errorFromResponse(response.status, text, response.headers.get('retry-after'));
  }

  return parseCompletion(text, model);
}

function providerMessage(text: string): string {
  try {
    const parsed = JSON.parse(text) as {
      error?: { message?: string } | string;
      message?: string;
    };
    if (typeof parsed.error === 'string') return parsed.error;
    return parsed.error?.message ?? parsed.message ?? text;
  } catch {
    return text;
  }
}

function errorFromResponse(status: number, text: string, retryAfter: string | null): LlmError {
  const details = truncate(providerMessage(text), 500);

  if (status === 401 || status === 403) {
    return new LlmError('auth', 'API key rejected. Check Settings.', {
      status,
      details,
    });
  }
  if (status === 429) {
    return new LlmError(
      'rate_limit',
      retryAfter ? `Rate limited. Retry in ${retryAfter}s.` : 'Rate limited. Try again.',
      { status, details },
    );
  }
  if (status === 404) {
    return new LlmError('config', 'Model or endpoint not found.', {
      status,
      details,
    });
  }
  if (status === 400) {
    if (
      /insufficient credits|purchase more credits|credit balance|billing|payment required|quota exceeded/i.test(
        details,
      )
    ) {
      return new LlmError('config', 'Provider has no credits left.', {
        status,
        details,
      });
    }
    return new LlmError('bad_response', 'Request rejected (400).', {
      status,
      details,
    });
  }
  return new LlmError('network', `Provider error (${status}).`, {
    status,
    details,
  });
}

interface CompletionPayload {
  choices?: {
    message?: { content?: string | { type?: string; text?: string }[] };
    text?: string;
    finish_reason?: string;
  }[];
}

function parseCompletion(text: string, model: string): { content: string; model: string } {
  let payload: CompletionPayload;
  try {
    payload = JSON.parse(text) as CompletionPayload;
  } catch {
    throw new LlmError('bad_response', 'Invalid provider response.', {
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
    throw new LlmError('bad_response', 'Empty provider response.', {
      details: truncate(text, 300),
    });
  }

  if (choice?.finish_reason === 'length') {
    throw new LlmError('bad_response', 'Model hit output limit.', {
      details: truncate(content, 300),
    });
  }

  return { content, model };
}

export async function chat(
  messages: ChatMessage[],
  settings: Settings,
  options: ChatOptions = {},
): Promise<string> {
  try {
    const result = await requestCompletion({ messages, settings, options });
    return result.content;
  } catch (error) {
    if (error instanceof LlmError && error.status === 400) {
      const details = (error.details ?? '').toLowerCase();
      if (options.json && details.includes('response_format')) {
        const result = await requestCompletion({
          messages,
          settings,
          options,
          override: { response_format: undefined },
        });
        return result.content;
      }
      if (details.includes('temperature') || details.includes('max_tokens')) {
        const result = await requestCompletion({
          messages,
          settings,
          options,
          override: { temperature: undefined, max_tokens: undefined },
        });
        return result.content;
      }
    }
    throw error;
  }
}

export function parseJsonObject(raw: string): unknown {
  try {
    return extractJson(raw);
  } catch (error) {
    throw new LlmError('bad_response', 'Invalid model JSON.', {
      details: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function testConnection(
  overrides: { settings?: Settings; apiKey?: string } = {},
): Promise<TestResult> {
  const settings = overrides.settings ?? (await getSettings());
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
    {
      json: true,
      maxTokens: 40,
      temperature: 0,
      timeoutMs: 30_000,
      apiKey: overrides.apiKey,
    },
  );

  return {
    model: currentModelLabel(settings),
    latencyMs: Date.now() - started,
    sample: truncate(sample, 120),
  };
}
