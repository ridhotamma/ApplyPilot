export type Platform =
  | 'jobstreet'
  | 'glints'
  | 'linkedin'
  | 'kalibrr'
  | 'indeed'
  | 'generic';

export type Language = 'en' | 'id';

export type ApplicationStatus =
  | 'draft'
  | 'ready'
  | 'applied'
  | 'external'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'failed'
  | 'skipped';

export interface ProfileLinks {
  linkedin?: string;
  github?: string;
  portfolio?: string;
}

export interface ExperienceItem {
  id: string;
  company: string;
  title: string;
  start: string;
  end: string;
  location?: string;
  bullets: string[];
  tech: string[];
}

export interface EducationItem {
  id: string;
  school: string;
  degree: string;
  field?: string;
  start?: string;
  end?: string;
  notes?: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  bullets: string[];
  link?: string;
  tech: string[];
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer?: string;
  year?: string;
  url?: string;
}

export interface LanguageItem {
  name: string;
  level: string;
}

export interface Profile {
  id: 'me';
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: ProfileLinks;
  summary: string;
  skills: string[];
  languages: LanguageItem[];
  experience: ExperienceItem[];
  education: EducationItem[];
  projects: ProjectItem[];
  certifications: CertificationItem[];
  updatedAt: number;
}

export interface JobContext {
  platform: Platform;
  url: string;
  title: string;
  company: string;
  location?: string;
  salary?: string;
  description: string;
  employmentType?: string;
  postedAt?: string;
  language?: Language;
}

export interface JobCard {
  platform: Platform;
  url: string;
  title: string;
  company: string;
  location?: string;
  salary?: string;
  snippet?: string;
}

export interface Job {
  id: string;
  platform: Platform;
  url: string;
  title: string;
  company: string;
  location?: string;
  salary?: string;
  description?: string;
  employmentType?: string;
  postedAt?: string;
  language?: Language;
  score?: number;
  matchedSkills?: string[];
  missingSkills?: string[];
  reasons?: string[];
  status: 'discovered' | 'shortlisted' | 'archived';
  capturedAt: number;
  sourceSearchId?: string;
  snippet?: string;
}

export interface CoverLetter {
  greeting: string;
  paragraphs: string[];
  closing: string;
  fullText: string;
}

export interface GeneratedDocs {
  language: Language;
  headline: string;
  summary: string;
  experience: { id: string; bullets: string[] }[];
  skills: string[];
  matchedKeywords: string[];
  gaps: string[];
  coverLetter: CoverLetter;
  warnings: string[];
}

export interface CvVersion {
  id: string;
  jobId: string;
  createdAt: number;
  updatedAt: number;
  language: Language;
  headline: string;
  summary: string;
  experience: { id: string; bullets: string[] }[];
  skills: string[];
  matchedKeywords: string[];
  gaps: string[];
  coverLetter: CoverLetter;
  warnings: string[];
  edited: boolean;
}

export interface FillReport {
  filled: string[];
  skipped: string[];
  files: string[];
  warnings: string[];
  externalAts?: string | null;
  applyClicked?: boolean;
  applyMessage?: string;
}

export interface PdfFile {
  base64: string;
  fileName: string;
}

export interface FillPayload {
  profile: Profile;
  settings: Settings;
  documents?: {
    cv?: PdfFile;
    coverLetter?: PdfFile;
  };
  coverLetterText?: string;
}

export interface SearchSource {
  id: string;
  platform: Platform;
  label: string;
  url: string;
  lastScanAt?: number;
  lastScanCount?: number;
  lastError?: string;
}

export interface Application {
  id: string;
  jobId: string;
  job: Job;
  cvVersionId: string;
  status: ApplicationStatus;
  createdAt: number;
  appliedAt?: number;
  notes?: string;
  fillReport?: FillReport;
  duplicateOf?: string;
}

export type LlmProvider =
  | 'openai'
  | 'openrouter'
  | 'gemini'
  | 'commandcode'
  | 'custom';

export interface LlmSettings {
  provider: LlmProvider;
  model: string;
  baseUrl: string;
  sessionOnly: boolean;
}

export interface DefaultAnswers {
  salaryExpectation: string;
  noticePeriod: string;
  workAuthorization: string;
  willingToRelocate: string;
  earliestStart: string;
}

export interface Settings {
  llm: LlmSettings;
  languageMode: 'auto' | 'en' | 'id';
  dailyCap: number;
  mustHaveKeywords: string[];
  defaults: DefaultAnswers;
}

export interface Diagnostic {
  at: number;
  level: 'info' | 'warn' | 'error';
  scope: string;
  message: string;
}

export interface ScoreResult {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  reasons: string[];
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ParsedCv {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: ProfileLinks;
  summary: string;
  skills: string[];
  languages: LanguageItem[];
  experience: Omit<ExperienceItem, 'id'>[];
  education: Omit<EducationItem, 'id'>[];
  projects: Omit<ProjectItem, 'id'>[];
  certifications: Omit<CertificationItem, 'id'>[];
  warnings: string[];
}
