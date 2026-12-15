import { browser } from 'wxt/browser';
import { DEFAULT_SETTINGS, STORAGE_LIMITS } from '~/lib/constants';
import type { KeyStatus } from '~/lib/messages';
import { emptyProfile } from '~/lib/profile';
import type {
  CoverLetterDocument,
  CvDocument,
  Diagnostic,
  Job,
  Profile,
  SavedDocuments,
  Settings,
} from '~/lib/types';

export const STORAGE_KEYS = {
  profile: 'ap.profile',
  settings: 'ap.settings',
  documents: 'ap.documents',
  diagnostics: 'ap.diagnostics',
  llmKey: 'ap.llmKey',
  llmKeySession: 'ap.llmKeySession',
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

async function getSessionValue(key: string): Promise<string> {
  try {
    const result = await browser.storage.session.get(key);
    return (result[key] as string | undefined) ?? '';
  } catch {
    return '';
  }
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

export async function getApiKey(settings: Settings): Promise<string> {
  if (settings.llm.sessionOnly) {
    return getSessionValue(STORAGE_KEYS.llmKeySession);
  }
  return getLocal<string>(STORAGE_KEYS.llmKey, '');
}

export async function setApiKey(
  apiKey: string,
  sessionOnly: boolean,
): Promise<void> {
  const value = apiKey.trim();
  if (sessionOnly) {
    await setLocal(STORAGE_KEYS.llmKey, '');
    try {
      await browser.storage.session.set({ [STORAGE_KEYS.llmKeySession]: value });
    } catch {
      throw new Error(
        'Chrome refused session storage. Turn off session-only mode and save the key locally.',
      );
    }
    return;
  }

  try {
    await browser.storage.session.remove(STORAGE_KEYS.llmKeySession);
  } catch {
    // Session storage is optional.
  }
  await setLocal(STORAGE_KEYS.llmKey, value);
}

export async function getKeyStatus(): Promise<KeyStatus> {
  const [local, session] = await Promise.all([
    getLocal<string>(STORAGE_KEYS.llmKey, ''),
    getSessionValue(STORAGE_KEYS.llmKeySession),
  ]);
  return { hasLocal: Boolean(local), hasSession: Boolean(session) };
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

export async function saveCvForJob(
  job: Job,
  cv: CvDocument,
): Promise<SavedDocuments> {
  return upsertDocuments(job, { cv });
}

export async function saveCoverLetterForJob(
  job: Job,
  coverLetter: CoverLetterDocument,
): Promise<SavedDocuments> {
  return upsertDocuments(job, { coverLetter });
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
}

export async function exportAllData(): Promise<ExportedData> {
  const [profile, settings, documents] = await Promise.all([
    getProfile(),
    getSettings(),
    getDocuments(),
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

  return {
    profile: true,
    documents: documents.length,
  };
}

export async function clearAllData(): Promise<void> {
  await browser.storage.local.clear();
  try {
    await browser.storage.session.clear();
  } catch {
    // Session storage is optional.
  }
}
