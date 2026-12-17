import { browser } from 'wxt/browser';
import { DEFAULT_SETTINGS, STORAGE_LIMITS } from '~/lib/constants';
import type { KeyStatus } from '~/lib/messages';
import { emptyProfile } from '~/lib/profile';
import type {
  CoverLetterDocument,
  CvDocument,
  Diagnostic,
  HistoryEvent,
  HistoryEventType,
  Job,
  Language,
  Profile,
  SavedDocuments,
  Settings,
} from '~/lib/types';
import { uid } from '~/lib/util';

let documentWriteQueue: Promise<unknown> = Promise.resolve();
let historyWriteQueue: Promise<unknown> = Promise.resolve();

export const STORAGE_KEYS = {
  profile: 'ap.profile',
  settings: 'ap.settings',
  documents: 'ap.documents',
  history: 'ap.history',
  diagnostics: 'ap.diagnostics',
  llmKey: 'ap.llmKey',
} as const;

async function getLocal<T>(key: string, fallback: T): Promise<T> {
  const result = await browser.storage.local.get(key);
  const value = result[key] as T | undefined;
  return value ?? fallback;
}

async function setLocal(key: string, value: unknown): Promise<void> {
  await browser.storage.local.set({ [key]: value });
}

async function getList<T>(key: string): Promise<T[]> {
  return getLocal<T[]>(key, []);
}

async function setList<T>(key: string, items: T[], limit?: number): Promise<void> {
  await setLocal(key, limit ? items.slice(0, limit) : items);
}

function cleanList(values: string[]): string[] {
  return values.map((value) => value.trim()).filter(Boolean);
}

function sanitizeProfile(profile: Profile): Profile {
  return {
    ...profile,
    id: 'me',
    updatedAt: Date.now(),
    skills: cleanList(profile.skills),
    languages: profile.languages.filter((language) => language.name.trim()),
    experience: profile.experience
      .filter(
        (experience) =>
          experience.company.trim() ||
          experience.title.trim() ||
          experience.bullets.some((bullet) => bullet.trim()),
      )
      .map((experience) => ({
        ...experience,
        bullets: cleanList(experience.bullets),
        tech: cleanList(experience.tech),
      })),
    education: profile.education.filter(
      (education) => education.school.trim() || education.degree.trim(),
    ),
    projects: profile.projects
      .filter(
        (project) =>
          project.name.trim() ||
          project.description.trim() ||
          project.bullets.some((bullet) => bullet.trim()),
      )
      .map((project) => ({
        ...project,
        bullets: cleanList(project.bullets),
        tech: cleanList(project.tech),
      })),
    certifications: profile.certifications.filter((certification) =>
      certification.name.trim(),
    ),
  };
}

export async function getProfile(): Promise<Profile> {
  const stored = await getLocal<Partial<Profile> | null>(STORAGE_KEYS.profile, null);
  if (!stored) return emptyProfile();
  const base = emptyProfile();
  return {
    ...base,
    ...stored,
    links: { ...base.links, ...stored.links },
    experience: Array.isArray(stored.experience) ? stored.experience : [],
    education: Array.isArray(stored.education) ? stored.education : [],
    projects: Array.isArray(stored.projects) ? stored.projects : [],
    certifications: Array.isArray(stored.certifications) ? stored.certifications : [],
    skills: Array.isArray(stored.skills) ? stored.skills : [],
    languages: Array.isArray(stored.languages) ? stored.languages : [],
  };
}

export async function saveProfile(profile: Profile): Promise<Profile> {
  const next = sanitizeProfile(profile);
  await setLocal(STORAGE_KEYS.profile, next);
  return next;
}

export async function getSettings(): Promise<Settings> {
  const stored = await getLocal<Partial<Settings> | null>(STORAGE_KEYS.settings, null);
  if (!stored) return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    llm: { ...DEFAULT_SETTINGS.llm, ...stored.llm },
  };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await setLocal(STORAGE_KEYS.settings, {
    ...settings,
    llm: { ...settings.llm },
  });
}

export async function getApiKey(): Promise<string> {
  return getLocal<string>(STORAGE_KEYS.llmKey, '');
}

export async function setApiKey(apiKey: string): Promise<void> {
  await setLocal(STORAGE_KEYS.llmKey, apiKey.trim());
}

export async function getKeyStatus(): Promise<KeyStatus> {
  const key = await getLocal<string>(STORAGE_KEYS.llmKey, '');
  return { hasKey: Boolean(key) };
}

export async function getDocuments(): Promise<SavedDocuments[]> {
  return getList<SavedDocuments>(STORAGE_KEYS.documents);
}

export async function saveDocuments(documents: SavedDocuments[]): Promise<void> {
  await setList(STORAGE_KEYS.documents, documents, STORAGE_LIMITS.documents);
}

export async function getDocumentsForJob(
  jobId: string,
): Promise<SavedDocuments | null> {
  const documents = await getDocuments();
  return documents.find((item) => item.jobId === jobId) ?? null;
}

async function upsertDocuments(
  job: Job,
  patch: Partial<Pick<SavedDocuments, 'cv' | 'coverLetter'>>,
): Promise<SavedDocuments> {
  const documents = await getDocuments();
  const index = documents.findIndex((item) => item.jobId === job.id);
  const existing = index >= 0 ? documents[index] : undefined;
  const next: SavedDocuments = {
    jobId: job.id,
    job,
    cv: patch.cv ?? existing?.cv,
    coverLetter: patch.coverLetter ?? existing?.coverLetter,
    updatedAt: Date.now(),
  };
  if (index >= 0) documents.splice(index, 1, next);
  else documents.unshift(next);
  await saveDocuments(documents);
  return next;
}

function enqueueDocumentWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = documentWriteQueue.catch(() => undefined).then(task);
  documentWriteQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

export async function saveCvForJob(
  job: Job,
  cv: CvDocument,
): Promise<SavedDocuments> {
  return enqueueDocumentWrite(() => upsertDocuments(job, { cv }));
}

export async function saveCoverLetterForJob(
  job: Job,
  coverLetter: CoverLetterDocument,
): Promise<SavedDocuments> {
  return enqueueDocumentWrite(() =>
    upsertDocuments(job, { coverLetter }),
  );
}

export async function getHistory(): Promise<HistoryEvent[]> {
  return getList<HistoryEvent>(STORAGE_KEYS.history);
}

export async function saveHistory(events: HistoryEvent[]): Promise<void> {
  await setList(STORAGE_KEYS.history, events, STORAGE_LIMITS.history);
}

export async function clearHistory(): Promise<void> {
  await enqueueHistoryWrite(() => setLocal(STORAGE_KEYS.history, []));
}

function enqueueHistoryWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = historyWriteQueue.catch(() => undefined).then(task);
  historyWriteQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function historyJobSnapshot(job: Job): Omit<
  HistoryEvent,
  'id' | 'type' | 'at' | 'model'
> {
  return {
    jobId: job.id,
    platform: job.platform,
    url: job.url,
    title: job.title,
    company: job.company,
    location: job.location,
    salary: job.salary,
    employmentType: job.employmentType,
    language: job.language,
  };
}

export async function recordJobCaptured(job: Job): Promise<HistoryEvent> {
  return enqueueHistoryWrite(async () => {
    const history = await getHistory();
    const snapshot = historyJobSnapshot(job);
    const existingIndex = history.findIndex(
      (entry) => entry.type === 'job_captured' && entry.jobId === job.id,
    );

    if (existingIndex >= 0) {
      const existing = history[existingIndex]!;
      const updated: HistoryEvent = { ...existing, ...snapshot };
      const changed = (Object.keys(updated) as (keyof HistoryEvent)[]).some(
        (key) => updated[key] !== existing[key],
      );
      if (!changed) return existing;
      const next = [...history];
      next.splice(existingIndex, 1, updated);
      await saveHistory(next);
      return updated;
    }

    const entry: HistoryEvent = {
      id: uid('hist'),
      type: 'job_captured',
      at: Date.now(),
      ...snapshot,
    };
    await saveHistory([entry, ...history]);
    return entry;
  });
}

export async function recordDocumentGenerated(
  type: Extract<HistoryEventType, 'cv_generated' | 'cover_letter_generated'>,
  job: Job,
  details: { language: Language; model: string },
): Promise<HistoryEvent> {
  return enqueueHistoryWrite(async () => {
    const entry: HistoryEvent = {
      id: uid('hist'),
      type,
      at: Date.now(),
      ...historyJobSnapshot(job),
      language: details.language,
      model: details.model.trim() || undefined,
    };
    const history = await getHistory();
    await saveHistory([entry, ...history]);
    return entry;
  });
}

export async function getDiagnostics(): Promise<Diagnostic[]> {
  return getList<Diagnostic>(STORAGE_KEYS.diagnostics);
}

export async function logDiagnostic(
  scope: string,
  message: string,
  level: Diagnostic['level'] = 'info',
): Promise<void> {
  const existing = await getDiagnostics();
  const next: Diagnostic = { at: Date.now(), level, scope, message };
  await setList(
    STORAGE_KEYS.diagnostics,
    [next, ...existing],
    STORAGE_LIMITS.diagnostics,
  );
}

export interface ExportedData {
  version: 2;
  exportedAt: number;
  profile: Profile;
  settings: Settings;
  documents: SavedDocuments[];
  history: HistoryEvent[];
}

export async function exportAllData(): Promise<ExportedData> {
  const [profile, settings, documents, history] = await Promise.all([
    getProfile(),
    getSettings(),
    getDocuments(),
    getHistory(),
  ]);

  return {
    version: 2,
    exportedAt: Date.now(),
    profile,
    settings: {
      ...settings,
      llm: { ...settings.llm },
    },
    documents,
    history,
  };
}

export async function importAllData(raw: unknown): Promise<{
  profile: boolean;
  documents: number;
}> {
  if (!raw || typeof raw !== 'object') {
    throw new Error('That file does not look like an ApplyPilot export.');
  }
  const data = raw as Partial<ExportedData>;
  if (!data.profile || typeof data.profile !== 'object') {
    throw new Error('Export is missing a profile.');
  }

  await saveProfile(data.profile as Profile);
  if (data.settings) await saveSettings(data.settings as Settings);
  const documents = Array.isArray(data.documents)
    ? (data.documents as SavedDocuments[])
    : [];
  await saveDocuments(documents);
  const history = Array.isArray(data.history)
    ? (data.history as HistoryEvent[])
    : [];
  await enqueueHistoryWrite(() => saveHistory(history));

  return {
    profile: true,
    documents: documents.length,
  };
}

export async function clearAllData(): Promise<void> {
  await browser.storage.local.clear();
}
