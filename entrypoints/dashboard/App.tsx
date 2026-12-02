import { useCallback, useEffect, useMemo, useState } from 'react';
import { browser } from 'wxt/browser';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { Alert, Button, Spinner, Tabs } from '../../src/ui/components';
import { ApplicationsSection } from './sections/ApplicationsSection';
import { JobsSection } from './sections/JobsSection';
import { ProfileSection } from './sections/ProfileSection';
import { SettingsSection } from './sections/SettingsSection';
import { platformFromUrl } from '../../src/lib/constants';
import { isSameDay } from '../../src/lib/dedupe';
import { parsedCvToProfile } from '../../src/lib/llm';
import {
  errorMessage,
  type RuntimeResponse,
} from '../../src/lib/messages';
import { extractPdfText } from '../../src/lib/pdf-import';
import { profileCompleteness, sampleProfile } from '../../src/lib/profile';
import { scanSearches, type ScanUpdate } from '../../src/lib/scan';
import {
  clearAllData,
  exportAllData,
  getApiKey,
  getApplications,
  getJobs,
  getKeyStatus,
  getProfile,
  getSearches,
  getSettings,
  importAllData,
  saveApplications,
  saveProfile,
  saveSearches,
  saveSettings,
  setApiKey,
  updateJob,
} from '../../src/lib/storage';
import type {
  Application,
  Job,
  ParsedCv,
  Profile,
  SearchSource,
  Settings,
} from '../../src/lib/types';
import { uid } from '../../src/lib/util';

type Tab = 'profile' | 'jobs' | 'applications' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'applications', label: 'Applications' },
  { id: 'settings', label: 'Settings' },
];

const TAB_META: Record<Tab, { title: string; subtitle: string }> = {
  profile: {
    title: 'Profile',
    subtitle: 'The facts every tailored CV and cover letter is built from.',
  },
  jobs: {
    title: 'Jobs',
    subtitle: 'Scan saved searches, then open the roles worth tailoring.',
  },
  applications: {
    title: 'Applications',
    subtitle: 'Everything you have sent, with status and notes.',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Model, defaults, and local data.',
  },
};

interface Banner {
  tone: 'info' | 'success' | 'warn' | 'error';
  title?: string;
  text: string;
}

function initialTab(): Tab {
  const hash = location.hash.replace(/^#/, '');
  return TABS.some((tab) => tab.id === hash) ? (hash as Tab) : 'profile';
}

function downloadJson(data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `applypilot-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function App() {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileDraft, setProfileDraft] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [searches, setSearches] = useState<SearchSource[]>([]);
  const [keyStatus, setKeyStatus] = useState({
    hasLocal: false,
    hasSession: false,
  });
  const [banner, setBanner] = useState<Banner | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [importing, setImporting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState<Record<string, ScanUpdate>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [nextProfile, nextSettings, nextJobs, nextApplications, nextSearches, nextKeyStatus] =
        await Promise.all([
          getProfile(),
          getSettings(),
          getJobs(),
          getApplications(),
          getSearches(),
          getKeyStatus(),
        ]);
      setProfile(nextProfile);
      setProfileDraft(nextProfile);
      setSettings(nextSettings);
      setJobs(nextJobs);
      setApplications(nextApplications);
      setSearches(nextSearches);
      setKeyStatus(nextKeyStatus);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    const onHashChange = () => setTab(initialTab());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const changeTab = (next: Tab) => {
    setTab(next);
    history.replaceState(null, '', `#${next}`);
  };

  const appliedToday = useMemo(
    () =>
      applications.filter(
        (application) =>
          ['applied', 'external', 'interview', 'offer'].includes(
            application.status,
          ) &&
          application.appliedAt &&
          isSameDay(application.appliedAt),
      ).length,
    [applications],
  );

  const completeness = useMemo(
    () =>
      profileDraft
        ? profileCompleteness(profileDraft)
        : { pct: 0, missing: [] as string[] },
    [profileDraft],
  );

  const dirtyProfile = useMemo(
    () =>
      Boolean(
        profile &&
          profileDraft &&
          JSON.stringify(profile) !== JSON.stringify(profileDraft),
      ),
    [profile, profileDraft],
  );

  const saveProfileDraft = async () => {
    if (!profileDraft) return;
    setSavingProfile(true);
    try {
      const saved = await saveProfile(profileDraft);
      setProfile(saved);
      setProfileDraft(saved);
      setBanner({ tone: 'success', text: 'Profile saved locally.' });
    } catch (caught) {
      setBanner({ tone: 'error', text: errorMessage(caught) });
    } finally {
      setSavingProfile(false);
    }
  };

  const importPdf = async (file: File) => {
    setImporting(true);
    setBanner(null);
    try {
      const text = await extractPdfText(file);
      const response = (await browser.runtime.sendMessage({
        type: 'LLM_PARSE_CV',
        text,
      })) as RuntimeResponse<{ parsed: ParsedCv }>;
      if (!response.ok) throw new Error(response.error);

      const draft = parsedCvToProfile(response.data.parsed);
      setProfileDraft(draft);
      changeTab('profile');
      setBanner({
        tone: 'warn',
        title: 'Review the parsed CV',
        text:
          response.data.parsed.warnings.length > 0
            ? `${response.data.parsed.warnings.join(' · ')} — check every field, then click Save profile.`
            : 'Check every field for parsing mistakes, then click Save profile. Nothing is saved yet.',
      });
    } catch (caught) {
      setBanner({
        tone: 'error',
        title: 'Could not import that PDF',
        text: `${errorMessage(caught)} You can still paste your CV text into the profile form.`,
      });
    } finally {
      setImporting(false);
    }
  };

  const addSearch = async (label: string, url: string) => {
    const platform = platformFromUrl(url);
    if (platform === 'generic') {
      setBanner({
        tone: 'warn',
        title: 'Unsupported search URL',
        text: 'Scanning works on JobStreet, Glints, LinkedIn, Kalibrr, and Indeed. Open a job on another site and capture it manually from the side panel.',
      });
      return;
    }

    const next: SearchSource = {
      id: uid('search'),
      platform,
      label,
      url,
    };
    const list = [next, ...searches];
    await saveSearches(list);
    setSearches(list);
    setBanner({ tone: 'success', text: 'Search saved. Run a scan to score job cards.' });
  };

  const removeSearch = async (id: string) => {
    const list = searches.filter((search) => search.id !== id);
    await saveSearches(list);
    setSearches(list);
  };

  const scan = async (search?: SearchSource) => {
    if (!profile || !settings) return;
    const targets = search ? [search] : searches;
    if (targets.length === 0) return;

    setScanning(true);
    setProgress((current) => {
      const next = { ...current };
      for (const target of targets) delete next[target.id];
      return next;
    });
    setBanner(null);

    try {
      const result = await scanSearches(targets, profile, settings, (update) => {
        setProgress((current) => ({ ...current, [update.searchId]: update }));
      });
      const [nextJobs, nextSearches] = await Promise.all([getJobs(), getSearches()]);
      setJobs(nextJobs);
      setSearches(nextSearches);

      setBanner(
        result.errors > 0
          ? {
              tone: 'warn',
              title: 'Scan finished with errors',
              text: `${result.scanned} search(es) scanned, ${result.errors} failed. Check the messages under Saved searches.`,
            }
          : {
              tone: 'success',
              title: 'Scan complete',
              text: `${nextJobs.length} jobs in your shortlist. Open one, then click the ApplyPilot icon to tailor.`,
            },
      );
    } catch (caught) {
      setBanner({ tone: 'error', text: errorMessage(caught) });
    } finally {
      setScanning(false);
    }
  };

  const openJob = async (job: Job) => {
    await browser.tabs.create({ url: job.url, active: true });
    setBanner({
      tone: 'info',
      title: 'Job opened',
      text: 'Click the ApplyPilot toolbar icon to open the side panel on that tab, then tailor and fill.',
    });
  };

  const setJobStatus = async (id: string, status: Job['status']) => {
    const next = await updateJob(id, { status });
    setJobs(next);
  };

  const updateApplication = async (
    id: string,
    patch: Partial<Application>,
  ) => {
    const next = applications.map((application) =>
      application.id === id ? { ...application, ...patch } : application,
    );
    await saveApplications(next);
    setApplications(next);
  };

  const deleteApplication = async (id: string) => {
    const next = applications.filter((application) => application.id !== id);
    await saveApplications(next);
    setApplications(next);
  };

  const exportData = async () => {
    try {
      const data = await exportAllData();
      downloadJson(data);
      setBanner({ tone: 'success', text: 'Export downloaded. API key excluded.' });
    } catch (caught) {
      setBanner({ tone: 'error', text: errorMessage(caught) });
    }
  };

  const importData = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const result = await importAllData(parsed);
      await loadAll();
      setBanner({
        tone: 'success',
        text: `Imported profile, ${result.jobs} jobs, and ${result.applications} applications. Re-enter your API key if needed.`,
      });
    } catch (caught) {
      setBanner({ tone: 'error', text: errorMessage(caught) });
    }
  };

  const deleteAll = async () => {
    await clearAllData();
    await loadAll();
    setBanner({
      tone: 'warn',
      text: 'All local ApplyPilot data was deleted, including the API key.',
    });
  };

  const saveSettingsDraft = async (
    nextSettings: Settings,
    apiKey: string,
  ) => {
    if (!settings) return;
    const sanitized: Settings = {
      ...nextSettings,
      mustHaveKeywords: nextSettings.mustHaveKeywords
        .map((keyword) => keyword.trim())
        .filter(Boolean),
    };
    const modeChanged =
      settings.llm.sessionOnly !== sanitized.llm.sessionOnly;

    await saveSettings(sanitized);

    if (apiKey) {
      await setApiKey(apiKey, sanitized.llm.sessionOnly);
    } else if (modeChanged) {
      const existing = await getApiKey(settings);
      if (existing) {
        await setApiKey(existing, sanitized.llm.sessionOnly);
      }
    }

    setSettings(sanitized);
    setKeyStatus(await getKeyStatus());
  };

  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <Spinner label="Reading local data…" />
      </Box>
    );
  }

  const setupNeeded =
    !profile?.fullName ||
    (!keyStatus.hasLocal && !keyStatus.hasSession);

  return (
    <Box className="app-shell">
      <AppBar
        position="sticky"
        color="inherit"
        elevation={0}
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'rgba(255, 255, 255, 0.94)',
          backdropFilter: 'blur(12px)',
        }}
      >
        <Toolbar
          sx={{
            maxWidth: 1280,
            width: '100%',
            mx: 'auto',
            px: { xs: 2.5, md: 5 },
            minHeight: { xs: 'auto', sm: 64 },
            flexWrap: { xs: 'wrap', md: 'nowrap' },
            gap: { xs: 1, md: 3 },
            py: { xs: 1, md: 0 },
          }}
        >
          <Box sx={{ mr: 'auto' }}>
            <Typography
              sx={{
                fontSize: 18,
                fontWeight: 700,
                lineHeight: 1.2,
                letterSpacing: '-0.02em',
              }}
            >
              ApplyPilot
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block' }}
            >
              Local-first job applications
            </Typography>
          </Box>

          <Tabs
            tabs={TABS}
            value={tab}
            onChange={changeTab}
            className="dashboard-nav"
          />

          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ whiteSpace: 'nowrap' }}
          >
            {appliedToday} today
          </Typography>
        </Toolbar>
      </AppBar>

      <Box
        sx={{
          maxWidth: 1280,
          mx: 'auto',
          px: { xs: 2.5, md: 5 },
          pb: 10,
        }}
      >
        <Box sx={{ pt: { xs: 4, md: 7 }, pb: { xs: 2.5, md: 3.5 } }}>
          <Typography
            variant="h1"
            sx={{ fontSize: { xs: 30, md: 36 } }}
          >
            {TAB_META[tab].title}
          </Typography>
          <Typography
            variant="body1"
            color="text.secondary"
            sx={{ mt: 1, maxWidth: 560 }}
          >
            {TAB_META[tab].subtitle}
          </Typography>
        </Box>

        <Stack spacing={2}>
          {banner && (
            <Alert
              tone={banner.tone}
              title={banner.title}
              action={
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setBanner(null)}
                >
                  Dismiss
                </Button>
              }
            >
              {banner.text}
            </Alert>
          )}

          {setupNeeded && (
            <Paper
              variant="outlined"
              sx={{
                p: 2,
                display: 'flex',
                flexDirection: { xs: 'column', sm: 'row' },
                alignItems: { xs: 'flex-start', sm: 'center' },
                justifyContent: 'space-between',
                gap: 2,
                bgcolor: 'grey.50',
              }}
            >
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Finish setup
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {!profile?.fullName &&
                  !keyStatus.hasLocal &&
                  !keyStatus.hasSession
                    ? 'Add your profile and a model key to start.'
                    : !profile?.fullName
                      ? 'Add your profile to start tailoring.'
                      : 'Add a model key to start tailoring.'}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1}>
                {!profile?.fullName && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => changeTab('profile')}
                  >
                    Profile
                  </Button>
                )}
                {!keyStatus.hasLocal && !keyStatus.hasSession && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => changeTab('settings')}
                  >
                    Add model key
                  </Button>
                )}
              </Stack>
            </Paper>
          )}
        </Stack>

        <Box component="main" sx={{ mt: 3 }}>
        {tab === 'profile' && profileDraft && (
          <ProfileSection
            draft={profileDraft}
            completeness={completeness}
            saving={savingProfile}
            importing={importing}
            dirty={dirtyProfile}
            onChange={setProfileDraft}
            onSave={() => void saveProfileDraft()}
            onImportPdf={(file) => void importPdf(file)}
            onLoadSample={() => {
              setProfileDraft(sampleProfile());
              setBanner({
                tone: 'warn',
                text: 'Example profile loaded. Replace the fictional details before applying.',
              });
            }}
          />
        )}

        {tab === 'jobs' && (
          <JobsSection
            jobs={jobs}
            searches={searches}
            scanning={scanning}
            progress={progress}
            onAddSearch={addSearch}
            onRemoveSearch={(id) => void removeSearch(id)}
            onScan={(search) => void scan(search)}
            onOpenJob={(job) => void openJob(job)}
            onSetJobStatus={(id, status) => void setJobStatus(id, status)}
          />
        )}

        {tab === 'applications' && (
          <ApplicationsSection
            applications={applications}
            onUpdate={(id, patch) => void updateApplication(id, patch)}
            onDelete={(id) => void deleteApplication(id)}
            onExport={() => void exportData()}
            onImport={(file) => void importData(file)}
          />
        )}

        {tab === 'settings' && settings && (
          <SettingsSection
            settings={settings}
            keyStatus={keyStatus}
            onSave={saveSettingsDraft}
            onExport={() => void exportData()}
            onImport={(file) => void importData(file)}
            onDeleteAll={() => void deleteAll()}
          />
        )}
        </Box>

        <Box
          component="footer"
          sx={{ mt: 7, pt: 3, borderTop: 1, borderColor: 'divider' }}
        >
          <Typography variant="caption" color="text.secondary">
            Local-only. Nothing is submitted without you.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
