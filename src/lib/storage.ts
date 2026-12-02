import { browser } from 'wxt/browser';
import { DEFAULT_SETTINGS, STORAGE_LIMITS } from './constants';
import { emptyProfile } from './profile';
import type {
  Application,
  CvVersion,
  Diagnostic,
  Job,
  Profile,
  SearchSource,
  Settings,
} from './types';
import { isSameDay } from './dedupe';

export const STORAGE_KEYS = {
  profile: 'ap.profile',
  settings: 'ap.settings',
  jobs: 'ap.jobs',
  cvVersions: 'ap.cvVersions',
  applications: 'ap.applications',
  searches: 'ap.searches',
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

export async function getProfile(): Promise<Profile> {
  const stored = await getLocal<Partial<Profile> | null>(STORAGE_KEYS.profile, null);
  if (!stored) return emptyProfile();
  return {
    ...emptyProfile(),
    ...stored,
    links: { ...stored.links },
    experience: Array.isArray(stored.experience) ? stored.experience : [],
    education: Array.isArray(stored.education) ? stored.education : [],
    projects: Array.isArray(stored.projects) ? stored.projects : [],
    certifications: Array.isArray(stored.certifications) ? stored.certifications : [],
    skills: Array.isArray(stored.skills) ? stored.skills : [],
    languages: Array.isArray(stored.languages) ? stored.languages : [],
  };
}

export async function saveProfile(profile: Profile): Promise<Profile> {
  const next: Profile = {
    ...profile,
    id: 'me',
    updatedAt: Date.now(),
    skills: profile.skills.map((skill) => skill.trim()).filter(Boolean),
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
        bullets: experience.bullets
          .map((bullet) => bullet.trim())
          .filter(Boolean),
        tech: experience.tech.map((tech) => tech.trim()).filter(Boolean),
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
        bullets: project.bullets.map((bullet) => bullet.trim()).filter(Boolean),
        tech: project.tech.map((tech) => tech.trim()).filter(Boolean),
      })),
    certifications: profile.certifications.filter((certification) =>
      certification.name.trim(),
    ),
  };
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
    defaults: { ...DEFAULT_SETTINGS.defaults, ...stored.defaults },
    mustHaveKeywords: Array.isArray(stored.mustHaveKeywords)
      ? stored.mustHaveKeywords
      : [],
  };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await setLocal(STORAGE_KEYS.settings, {
    ...settings,
    mustHaveKeywords: settings.mustHaveKeywords
      .map((keyword) => keyword.trim())
      .filter(Boolean),
  });
}

export async function getApiKey(settings: Settings): Promise<string> {
  const key = settings.llm.sessionOnly
    ? STORAGE_KEYS.llmKeySession
    : STORAGE_KEYS.llmKey;

  if (settings.llm.sessionOnly) {
    try {
      const result = await browser.storage.session.get(key);
      return (result[key] as string | undefined) ?? '';
    } catch {
      return '';
    }
  }

  return getLocal<string>(key, '');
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
  } else {
    try {
      await browser.storage.session.remove(STORAGE_KEYS.llmKeySession);
    } catch {
      // Session storage is optional.
    }
    await setLocal(STORAGE_KEYS.llmKey, value);
  }
}

export async function getKeyStatus(): Promise<{
  hasLocal: boolean;
  hasSession: boolean;
}> {
  const local = await getLocal<string>(STORAGE_KEYS.llmKey, '');
  let session = '';
  try {
    const result = await browser.storage.session.get(STORAGE_KEYS.llmKeySession);
    session = (result[STORAGE_KEYS.llmKeySession] as string | undefined) ?? '';
  } catch {
    // Ignore unavailable session storage.
  }
  return { hasLocal: Boolean(local), hasSession: Boolean(session) };
}

export async function getJobs(): Promise<Job[]> {
  return getLocal<Job[]>(STORAGE_KEYS.jobs, []);
}

export async function saveJobs(jobs: Job[]): Promise<void> {
  await setLocal(STORAGE_KEYS.jobs, jobs.slice(0, STORAGE_LIMITS.jobs));
}

export async function upsertJob(job: Job): Promise<Job[]> {
  const jobs = await getJobs();
  const index = jobs.findIndex((item) => item.id === job.id || item.url === job.url);
  if (index >= 0) {
    const existing = jobs[index];
    jobs[index] = { ...existing, ...job, status: existing?.status ?? job.status };
  } else {
    jobs.unshift(job);
  }
  const trimmed = jobs.slice(0, STORAGE_LIMITS.jobs);
  await saveJobs(trimmed);
  return trimmed;
}

export async function updateJob(
  jobId: string,
  patch: Partial<Job>,
): Promise<Job[]> {
  const jobs = await getJobs();
  const next = jobs.map((job) => (job.id === jobId ? { ...job, ...patch } : job));
  await saveJobs(next);
  return next;
}

export async function getCvVersions(): Promise<CvVersion[]> {
  return getLocal<CvVersion[]>(STORAGE_KEYS.cvVersions, []);
}

export async function saveCvVersion(version: CvVersion): Promise<CvVersion[]> {
  const versions = await getCvVersions();
  const index = versions.findIndex((item) => item.id === version.id);
  if (index >= 0) versions[index] = version;
  else versions.unshift(version);
  const trimmed = versions.slice(0, STORAGE_LIMITS.cvVersions);
  await setLocal(STORAGE_KEYS.cvVersions, trimmed);
  return trimmed;
}

export async function getCvForJob(jobId: string): Promise<CvVersion | null> {
  const versions = await getCvVersions();
  return versions.find((item) => item.jobId === jobId) ?? null;
}

export async function getApplications(): Promise<Application[]> {
  return getLocal<Application[]>(STORAGE_KEYS.applications, []);
}

export async function saveApplications(applications: Application[]): Promise<void> {
  await setLocal(
    STORAGE_KEYS.applications,
    applications.slice(0, STORAGE_LIMITS.applications),
  );
}

export async function upsertApplication(
  application: Application,
): Promise<Application[]> {
  const applications = await getApplications();
  const index = applications.findIndex((item) => item.id === application.id);
  if (index >= 0) applications[index] = application;
  else applications.unshift(application);
  const trimmed = applications.slice(0, STORAGE_LIMITS.applications);
  await saveApplications(trimmed);
  return trimmed;
}

export async function getSearches(): Promise<SearchSource[]> {
  return getLocal<SearchSource[]>(STORAGE_KEYS.searches, []);
}

export async function saveSearches(searches: SearchSource[]): Promise<void> {
  await setLocal(STORAGE_KEYS.searches, searches);
}

export async function getDiagnostics(): Promise<Diagnostic[]> {
  return getLocal<Diagnostic[]>(STORAGE_KEYS.diagnostics, []);
}

export async function logDiagnostic(
  scope: string,
  message: string,
  level: Diagnostic['level'] = 'info',
): Promise<void> {
  const existing = await getDiagnostics();
  const next: Diagnostic = { at: Date.now(), level, scope, message };
  await setLocal(
    STORAGE_KEYS.diagnostics,
    [next, ...existing].slice(0, STORAGE_LIMITS.diagnostics),
  );
}

export async function countAppliedToday(applications?: Application[]): Promise<number> {
  const list = applications ?? (await getApplications());
  return list.filter(
    (app) =>
      (app.status === 'applied' || app.status === 'external') &&
      Boolean(app.appliedAt) &&
      isSameDay(app.appliedAt),
  ).length;
}

export interface ExportedData {
  version: 1;
  exportedAt: number;
  profile: Profile;
  settings: Settings;
  jobs: Job[];
  cvVersions: CvVersion[];
  applications: Application[];
  searches: SearchSource[];
}

export async function exportAllData(): Promise<ExportedData> {
  const [profile, settings, jobs, cvVersions, applications, searches] =
    await Promise.all([
      getProfile(),
      getSettings(),
      getJobs(),
      getCvVersions(),
      getApplications(),
      getSearches(),
    ]);

  return {
    version: 1,
    exportedAt: Date.now(),
    profile,
    settings: {
      ...settings,
      llm: { ...settings.llm },
    },
    jobs,
    cvVersions,
    applications,
    searches,
  };
}

export async function importAllData(raw: unknown): Promise<{
  profile: boolean;
  jobs: number;
  applications: number;
}> {
  if (!raw || typeof raw !== 'object') {
    throw new Error('That file does not look like an ApplyPilot export.');
  }
  const data = raw as Partial<ExportedData>;
  if (!data.profile || !Array.isArray(data.jobs)) {
    throw new Error('Export is missing profile or jobs.');
  }

  await saveProfile(data.profile as Profile);
  if (data.settings) await saveSettings(data.settings as Settings);
  await saveJobs(data.jobs as Job[]);
  if (Array.isArray(data.cvVersions)) {
    await setLocal(STORAGE_KEYS.cvVersions, data.cvVersions);
  }
  if (Array.isArray(data.applications)) {
    await saveApplications(data.applications);
  }
  if (Array.isArray(data.searches)) {
    await saveSearches(data.searches);
  }

  return {
    profile: true,
    jobs: data.jobs.length,
    applications: Array.isArray(data.applications) ? data.applications.length : 0,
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
