import { browser } from 'wxt/browser';
import { countAppliedTodayFrom } from '~/lib/applications';
import { DEFAULT_SETTINGS, STORAGE_LIMITS } from '~/lib/constants';
import type { KeyStatus } from '~/lib/messages';
import { emptyProfile } from '~/lib/profile';
import type {
  Application,
  CvVersion,
  Diagnostic,
  Job,
  Profile,
  SearchSource,
  Settings,
} from '~/lib/types';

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
    defaults: { ...DEFAULT_SETTINGS.defaults, ...stored.defaults },
    mustHaveKeywords: Array.isArray(stored.mustHaveKeywords)
      ? stored.mustHaveKeywords
      : [],
  };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await setLocal(STORAGE_KEYS.settings, {
    ...settings,
    mustHaveKeywords: cleanList(settings.mustHaveKeywords),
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

export async function getJobs(): Promise<Job[]> {
  return getList<Job>(STORAGE_KEYS.jobs);
}

export async function saveJobs(jobs: Job[]): Promise<void> {
  await setList(STORAGE_KEYS.jobs, jobs, STORAGE_LIMITS.jobs);
}

export async function upsertJob(job: Job): Promise<Job[]> {
  const jobs = await getJobs();
  const index = jobs.findIndex((item) => item.id === job.id || item.url === job.url);
  if (index >= 0) {
    const existing = jobs[index];
    if (existing) {
      jobs[index] = {
        ...existing,
        ...job,
        status: existing.status ?? job.status,
      };
    }
  } else {
    jobs.unshift(job);
  }
  const trimmed = jobs.slice(0, STORAGE_LIMITS.jobs);
  await setLocal(STORAGE_KEYS.jobs, trimmed);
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
  return getList<CvVersion>(STORAGE_KEYS.cvVersions);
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
  return getList<Application>(STORAGE_KEYS.applications);
}

export async function saveApplications(applications: Application[]): Promise<void> {
  await setList(STORAGE_KEYS.applications, applications, STORAGE_LIMITS.applications);
}

export async function upsertApplication(
  application: Application,
): Promise<Application[]> {
  const applications = await getApplications();
  const index = applications.findIndex((item) => item.id === application.id);
  if (index >= 0) applications[index] = application;
  else applications.unshift(application);
  const trimmed = applications.slice(0, STORAGE_LIMITS.applications);
  await setLocal(STORAGE_KEYS.applications, trimmed);
  return trimmed;
}

export async function updateApplication(
  id: string,
  patch: Partial<Application>,
): Promise<Application[]> {
  const applications = await getApplications();
  const next = applications.map((application) =>
    application.id === id ? { ...application, ...patch } : application,
  );
  await saveApplications(next);
  return next;
}

export async function deleteApplication(id: string): Promise<Application[]> {
  const applications = await getApplications();
  const next = applications.filter((application) => application.id !== id);
  await saveApplications(next);
  return next;
}

export async function getSearches(): Promise<SearchSource[]> {
  return getList<SearchSource>(STORAGE_KEYS.searches);
}

export async function saveSearches(searches: SearchSource[]): Promise<void> {
  await setList(STORAGE_KEYS.searches, searches);
}

export async function updateSearch(
  searchId: string,
  patch: Partial<SearchSource>,
): Promise<SearchSource[]> {
  const searches = await getSearches();
  const next = searches.map((search) =>
    search.id === searchId ? { ...search, ...patch } : search,
  );
  await saveSearches(next);
  return next;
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

export async function countAppliedToday(applications?: Application[]): Promise<number> {
  const list = applications ?? (await getApplications());
  return countAppliedTodayFrom(list);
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
    await setList(STORAGE_KEYS.cvVersions, data.cvVersions, STORAGE_LIMITS.cvVersions);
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
