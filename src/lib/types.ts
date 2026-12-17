export type Platform =
  | 'jobstreet'
  | 'glints'
  | 'linkedin'
  | 'kalibrr'
  | 'indeed'
  | 'generic';

export type Language = 'en' | 'id';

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

export interface Job extends JobContext {
  id: string;
  language: Language;
}

export interface CoverLetter {
  greeting: string;
  paragraphs: string[];
  closing: string;
}

export interface GeneratedCv {
  language: Language;
  headline: string;
  summary: string;
  experience: { id: string; bullets: string[] }[];
  skills: string[];
  matchedKeywords: string[];
  gaps: string[];
  warnings: string[];
}

export interface CvDocument extends GeneratedCv {
  edited: boolean;
  updatedAt: number;
}

export interface GeneratedCoverLetter extends CoverLetter {
  language: Language;
  fullText: string;
  warnings: string[];
}

export interface CoverLetterDocument extends GeneratedCoverLetter {
  edited: boolean;
  updatedAt: number;
}

export interface SavedDocuments {
  jobId: string;
  job: Job;
  cv?: CvDocument;
  coverLetter?: CoverLetterDocument;
  updatedAt: number;
}

export type HistoryEventType =
  | 'job_captured'
  | 'cv_generated'
  | 'cover_letter_generated';

export interface HistoryEvent {
  id: string;
  type: HistoryEventType;
  at: number;
  jobId: string;
  platform: Platform;
  url: string;
  title: string;
  company: string;
  location?: string;
  salary?: string;
  employmentType?: string;
  language?: Language;
  model?: string;
}

export type LlmProvider =
  | 'openai'
  | 'openrouter'
  | 'gemini'
  | 'commandcode'
  | 'opencode'
  | 'custom';

export interface LlmSettings {
  provider: LlmProvider;
  model: string;
  baseUrl: string;
}

export interface Settings {
  llm: LlmSettings;
  languageMode: 'auto' | 'en' | 'id';
}

export interface Diagnostic {
  at: number;
  level: 'info' | 'warn' | 'error';
  scope: string;
  message: string;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ProfileLinkPage {
  url: string;
  finalUrl: string;
  title: string;
  text: string;
}

export interface ProfileLinkError {
  url: string;
  error: string;
}

export interface ProfileLinksFetchResult {
  pages: ProfileLinkPage[];
  errors: ProfileLinkError[];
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
