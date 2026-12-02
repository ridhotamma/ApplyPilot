import { useCallback, useEffect, useMemo, useState } from 'react';
import { browser } from 'wxt/browser';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Alert, Button, IconButton, Spinner } from '../../src/ui/components';
import {
  ApplicationsIcon,
  LockIcon,
  MenuIcon,
  OverviewIcon,
  ProfileIcon,
  SettingsIcon,
  WorkIcon,
} from '../../src/ui/icons';
import { ApplicationsSection } from './sections/ApplicationsSection';
import { JobsSection } from './sections/JobsSection';
import { OverviewSection } from './sections/OverviewSection';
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

type Tab = 'overview' | 'profile' | 'jobs' | 'applications' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Profile' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'applications', label: 'Applications' },
  { id: 'settings', label: 'Settings' },
];

const TAB_META: Record<Tab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    subtitle: 'Your job search at a glance.',
  },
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
  return TABS.some((tab) => tab.id === hash) ? (hash as Tab) : 'overview';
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
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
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
    setMobileOpen(false);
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

  const navCount = (id: Tab): number | undefined => {
    if (id === 'jobs') {
      return jobs.filter((job) => job.status !== 'archived').length;
    }
    if (id === 'applications') return applications.length;
    return undefined;
  };

  const navIcon = (id: Tab) => {
    switch (id) {
      case 'overview':
        return <OverviewIcon fontSize="small" />;
      case 'profile':
        return <ProfileIcon fontSize="small" />;
      case 'jobs':
        return <WorkIcon fontSize="small" />;
      case 'applications':
        return <ApplicationsIcon fontSize="small" />;
      case 'settings':
        return <SettingsIcon fontSize="small" />;
    }
  };

  const drawerContent = (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        p: 2,
      }}
    >
      <Stack
        direction="row"
        spacing={1.25}
        sx={{ alignItems: 'center', px: 1, mb: 3 }}
      >
        <Avatar
          variant="rounded"
          src="/icon/48.png"
          alt="ApplyPilot"
          sx={{ width: 32, height: 32, bgcolor: '#0a1317' }}
        >
          A
        </Avatar>
        <Box>
          <Typography
            sx={{ fontSize: 16, fontWeight: 700, lineHeight: 1.2 }}
          >
            ApplyPilot
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Job copilot
          </Typography>
        </Box>
      </Stack>

      <List component="nav" aria-label="Sections" disablePadding>
        {TABS.map((item) => {
          const count = navCount(item.id);
          const selected = tab === item.id;
          return (
            <ListItemButton
              key={item.id}
              selected={selected}
              onClick={() => changeTab(item.id)}
              sx={{
                borderRadius: 2,
                mb: 0.5,
                minHeight: 44,
                px: 1.25,
                '&.Mui-selected': {
                  bgcolor: 'grey.100',
                  '&:hover': { bgcolor: 'grey.200' },
                },
                '&.Mui-selected .MuiListItemIcon-root': {
                  color: 'text.primary',
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 32,
                  color: selected ? 'text.primary' : 'text.secondary',
                }}
              >
                {navIcon(item.id)}
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                slotProps={{
                  primary: {
                    sx: {
                      fontSize: 14,
                      fontWeight: selected ? 700 : 500,
                      letterSpacing: '-0.14px',
                    },
                  },
                }}
              />
              {typeof count === 'number' && count > 0 && (
                <Chip
                  label={count}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: 10,
                    fontWeight: 700,
                    bgcolor: selected ? 'grey.200' : 'grey.100',
                  }}
                />
              )}
            </ListItemButton>
          );
        })}
      </List>

      <Box sx={{ mt: 'auto' }}>
        <Divider sx={{ mb: 2 }} />
        <Stack spacing={0.75} sx={{ px: 1.25 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <LockIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
            <Typography variant="caption" sx={{ fontWeight: 700 }}>
              Local only
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Nothing auto-submits.
          </Typography>
        </Stack>
      </Box>
    </Box>
  );

  return (
    <Box className="app-shell" sx={{ display: 'flex', minHeight: '100vh' }}>
      {isDesktop ? (
        <Drawer
          variant="permanent"
          open
          sx={{
            width: 260,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              width: 260,
              boxSizing: 'border-box',
              borderRight: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
            },
          }}
        >
          {drawerContent}
        </Drawer>
      ) : (
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            '& .MuiDrawer-paper': {
              width: 260,
              boxSizing: 'border-box',
            },
          }}
        >
          {drawerContent}
        </Drawer>
      )}

      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        {!isDesktop && (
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
            <Toolbar sx={{ minHeight: 56, px: 2, gap: 1 }}>
              <IconButton
                label="Open navigation"
                onClick={() => setMobileOpen(true)}
              >
                <MenuIcon />
              </IconButton>
              <Avatar
                variant="rounded"
                src="/icon/32.png"
                alt="ApplyPilot"
                sx={{ width: 26, height: 26, bgcolor: '#0a1317' }}
              >
                A
              </Avatar>
              <Typography sx={{ fontSize: 15, fontWeight: 700 }}>
                ApplyPilot
              </Typography>
              <Box sx={{ flex: 1 }} />
              <Typography variant="caption" color="text.secondary">
                {appliedToday} today
              </Typography>
            </Toolbar>
          </AppBar>
        )}

        <Box
          sx={{
            maxWidth: 1200,
            mx: 'auto',
            px: { xs: 2.5, md: 4 },
            pt: { xs: 3, md: 5 },
            pb: 8,
          }}
        >
          <Box sx={{ mb: 3 }}>
            <Typography
              variant="h1"
              sx={{ fontSize: { xs: 28, md: 36 } }}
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
        {tab === 'overview' && (
          <OverviewSection
            applications={applications}
            jobs={jobs}
            settings={settings}
            appliedToday={appliedToday}
            onNavigate={changeTab}
            onOpenJob={(job) => void openJob(job)}
          />
        )}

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
      </Box>
    </Box>
    </Box>
  );
}
