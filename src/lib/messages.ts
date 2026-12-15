import type {
  ChatMessage,
  FillPayload,
  FillReport,
  GeneratedDocs,
  Job,
  JobCard,
  JobContext,
  ParsedCv,
  Platform,
  Profile,
  Settings,
} from '~/lib/types';

export interface KeyStatus {
  hasLocal: boolean;
  hasSession: boolean;
}

export interface FindApplyResult {
  found: boolean;
  clicked: boolean;
  message: string;
  url: string;
  externalAts?: string | null;
}

export interface GenerateResult {
  docs: GeneratedDocs;
  model: string;
}

export interface TestResult {
  model: string;
  latencyMs: number;
  sample: string;
}

export interface ParseCvResult {
  parsed: ParsedCv;
}

export type ContentRequest =
  | { type: 'PING' }
  | { type: 'GET_JOB' }
  | { type: 'SCAN_SEARCH' }
  | { type: 'FIND_APPLY'; click: boolean }
  | { type: 'FILL_FORM'; payload: FillPayload };

export interface ContentResponseData {
  PING: { platform: Platform; url: string };
  GET_JOB: JobContext;
  SCAN_SEARCH: JobCard[];
  FIND_APPLY: FindApplyResult;
  FILL_FORM: FillReport;
}

export type RuntimeRequest =
  | { type: 'LLM_TEST' }
  | {
      type: 'LLM_GENERATE';
      profile: Profile;
      job: Job;
      languageMode: Settings['languageMode'];
    }
  | { type: 'LLM_PARSE_CV'; text: string }
  | { type: 'LLM_CHAT'; messages: ChatMessage[]; json?: boolean }
  | { type: 'GET_KEY_STATUS' };

export interface RuntimeResponseData {
  LLM_TEST: TestResult;
  LLM_GENERATE: GenerateResult;
  LLM_PARSE_CV: ParseCvResult;
  LLM_CHAT: { text: string };
  GET_KEY_STATUS: KeyStatus;
}

export interface RuntimeSuccess<T> {
  ok: true;
  data: T;
}

export interface RuntimeFailure {
  ok: false;
  error: string;
  code?: string;
}

export type RuntimeResponse<T> = RuntimeSuccess<T> | RuntimeFailure;

export type BackgroundResponse<T extends RuntimeRequest['type']> = RuntimeResponse<
  RuntimeResponseData[T]
>;

export type ContentResponse<T extends ContentRequest['type']> = RuntimeResponse<
  ContentResponseData[T]
>;

export function isRuntimeFailure(value: unknown): value is RuntimeFailure {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'ok' in value &&
      (value as { ok?: boolean }).ok === false,
  );
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Something went wrong.';
}
