import type {
  CvDocument,
  GeneratedCoverLetter,
  GeneratedCv,
  Job,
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

export interface GenerateCvResult {
  cv: GeneratedCv;
  model: string;
}

export interface GenerateCoverLetterResult {
  coverLetter: GeneratedCoverLetter;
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
  | { type: 'GET_JOB' };

export interface ContentResponseData {
  PING: { platform: Platform; url: string };
  GET_JOB: JobContext;
}

export type RuntimeRequest =
  | { type: 'LLM_TEST' }
  | {
      type: 'LLM_GENERATE_CV';
      profile: Profile;
      job: Job;
      languageMode: Settings['languageMode'];
    }
  | {
      type: 'LLM_GENERATE_COVER_LETTER';
      profile: Profile;
      job: Job;
      languageMode: Settings['languageMode'];
      cv?: Pick<CvDocument, 'headline' | 'summary' | 'language'>;
    }
  | { type: 'LLM_PARSE_CV'; text: string }
  | { type: 'GET_KEY_STATUS' };

export interface RuntimeResponseData {
  LLM_TEST: TestResult;
  LLM_GENERATE_CV: GenerateCvResult;
  LLM_GENERATE_COVER_LETTER: GenerateCoverLetterResult;
  LLM_PARSE_CV: ParseCvResult;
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
