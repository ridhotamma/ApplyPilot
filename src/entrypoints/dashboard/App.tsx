import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { browser } from 'wxt/browser';
import { downloadJson } from '~/lib/files';
import { parseCvText, parsedCvToProfile } from '~/lib/llm';
import { errorMessage } from '~/lib/messages';
import { extractPdfText } from '~/lib/pdf-import';
import { mergeImportedProfile, profileCompleteness } from '~/lib/profile';
import {
  fetchProfilePages,
  parseProfileUrls,
  profileLinkOrigins,
} from '~/lib/profile-links';
import {
  clearAllData,
  clearHistory,
  exportAllData,
  getDocuments,
  getHistory,
  getKeyStatus,
  getProfile,
  getSettings,
  importAllData,
  saveProfile,
  saveSettings,
  setApiKey,
  STORAGE_KEYS,
} from '~/lib/storage';
import type {
  HistoryEvent,
  Profile,
  SavedDocuments,
  Settings,
} from '~/lib/types';
import { MenuIcon } from '~/ui/icons';
import { DashboardSidebar } from '~/entrypoints/dashboard/components/DashboardSidebar';
import { initialTab, TAB_META, type Tab } from '~/entrypoints/dashboard/navigation';
import { HistorySection } from '~/entrypoints/dashboard/sections/HistorySection';
import { ProfileSection } from '~/entrypoints/dashboard/sections/ProfileSection';
import { SettingsSection } from '~/entrypoints/dashboard/sections/SettingsSection';
import { AlertCloseButton } from '~/ui/AlertCloseButton';

interface Banner {
  tone: 'info' | 'success' | 'warn' | 'error';
  title?: string;
  text: string;
}

function profileFingerprint(profile: Profile): string {
  const { updatedAt: _updatedAt, ...content } = profile;
  return JSON.stringify(content);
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
  const [historyEntries, setHistoryEntries] = useState<HistoryEvent[]>([]);
  const [documents, setDocuments] = useState<SavedDocuments[]>([]);
  const [keyStatus, setKeyStatus] = useState({ hasKey: false });
  const [banner, setBanner] = useState<Banner | null>(null);
  const [importing, setImporting] = useState(false);
  const [analyzingLinks, setAnalyzingLinks] = useState(false);
  const [pendingImport, setPendingImport] = useState<{
    name: string;
    data: unknown;
  } | null>(null);
  const [importingData, setImportingData] = useState(false);
  const savedProfileFingerprintRef = useRef('');
  const autosaveQueueRef = useRef<Promise<void>>(Promise.resolve());

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [
        nextProfile,
        nextSettings,
        nextKeyStatus,
        nextHistory,
        nextDocuments,
      ] = await Promise.all([
        getProfile(),
        getSettings(),
        getKeyStatus(),
        getHistory(),
        getDocuments(),
      ]);
      setProfile(nextProfile);
      setProfileDraft(nextProfile);
      savedProfileFingerprintRef.current = profileFingerprint(nextProfile);
      setSettings(nextSettings);
      setKeyStatus(nextKeyStatus);
      setHistoryEntries(nextHistory);
      setDocuments(nextDocuments);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    const listener = (
      changes: Record<string, { newValue?: unknown }>,
      area: string,
    ) => {
      if (area !== 'local') return;
      const nextHistory = changes[STORAGE_KEYS.history]?.newValue;
      if (Array.isArray(nextHistory)) {
        setHistoryEntries(nextHistory as HistoryEvent[]);
      }
      const nextDocuments = changes[STORAGE_KEYS.documents]?.newValue;
      if (Array.isArray(nextDocuments)) {
        setDocuments(nextDocuments as SavedDocuments[]);
      }
    };
    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
  }, []);

  const scrollToProfileDetails = useCallback(() => {
    let attempts = 0;
    const tryScroll = () => {
      const target = document.getElementById('profile-details');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (attempts++ < 20) window.setTimeout(tryScroll, 50);
    };
    window.setTimeout(tryScroll, 0);
  }, []);

  useEffect(() => {
    const openProfileDetails = () => {
      setTab('profile');
      history.replaceState(null, '', '#profile');
      scrollToProfileDetails();
    };
    const onHashChange = () => {
      const hash = window.location.hash.replace(/^#/, '');
      if (hash === 'profile-details') {
        openProfileDetails();
        return;
      }
      setTab(initialTab());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [scrollToProfileDetails]);

  useEffect(() => {
    if (loading) return;
    if (window.location.hash === '#profile-details') {
      setTab('profile');
      history.replaceState(null, '', '#profile');
      scrollToProfileDetails();
    }
  }, [loading, scrollToProfileDetails]);

  useEffect(() => {
    if (!profileDraft) return;
    const fingerprint = profileFingerprint(profileDraft);
    if (fingerprint === savedProfileFingerprintRef.current) return;
    const snapshot = profileDraft;
    const timer = window.setTimeout(() => {
      autosaveQueueRef.current = autosaveQueueRef.current
        .catch(() => undefined)
        .then(async () => {
          try {
            const saved = await saveProfile(snapshot);
            savedProfileFingerprintRef.current = profileFingerprint(saved);
            setProfile(saved);
            setProfileDraft((current) =>
              current === snapshot ? saved : current,
            );
          } catch (caught) {
            setBanner({
              tone: 'error',
              title: 'Save failed',
              text: errorMessage(caught),
            });
          }
        });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [profileDraft]);

  const changeTab = (next: Tab) => {
    setTab(next);
    setMobileOpen(false);
    history.replaceState(null, '', `#${next}`);
  };

  const goToProfileDetails = () => {
    changeTab('profile');
    scrollToProfileDetails();
  };

  const completeness = useMemo(
    () =>
      profileDraft
        ? profileCompleteness(profileDraft)
        : { pct: 0, missing: [] as string[] },
    [profileDraft],
  );

  const importPdf = async (file: File) => {
    setImporting(true);
    setBanner(null);
    try {
      const text = await extractPdfText(file);
      const parsed = await parseCvText(text, 'cv');
      const draft = parsedCvToProfile(parsed);
      setProfileDraft((current) =>
        current ? mergeImportedProfile(current, draft) : draft,
      );
      changeTab('profile');
      setBanner({
        tone: 'warn',
        title: 'Review imported CV',
        text: 'Check parsed fields.',
      });
    } catch (caught) {
      setBanner({
        tone: 'error',
        title: 'Import failed',
        text: errorMessage(caught),
      });
    } finally {
      setImporting(false);
    }
  };

  const importProfileLinks = async (input: string) => {
    if (!keyStatus.hasKey) {
      setBanner({
        tone: 'error',
        title: 'Model key missing',
        text: 'Add a key in Settings.',
      });
      return;
    }

    const urls = parseProfileUrls(input);
    if (urls.length === 0) {
      setBanner({
        tone: 'error',
        title: 'Add profile links',
        text: 'Paste at least one valid URL.',
      });
      return;
    }

    setAnalyzingLinks(true);
    setBanner(null);
    try {
      const granted = await browser.permissions.request({
        origins: profileLinkOrigins(urls),
      });
      if (!granted) {
        throw new Error('Permission denied.');
      }

      const fetched = await fetchProfilePages(urls);
      if (fetched.pages.length === 0) {
        throw new Error('Could not read the links.');
      }

      const combined = fetched.pages
        .map(
          (page) =>
            `SOURCE URL: ${page.finalUrl || page.url}\nPAGE TITLE: ${page.title}\n\n${page.text}`,
        )
        .join('\n\n---\n\n');
      const parsed = await parseCvText(combined, 'links');
      const draft = parsedCvToProfile(parsed);
      setProfileDraft((current) =>
        current ? mergeImportedProfile(current, draft) : draft,
      );
      changeTab('profile');

      setBanner({
        tone: 'warn',
        title: 'Review autofilled profile',
        text:
          fetched.errors.length > 0
            ? 'Autofilled with warnings. Check fields.'
            : 'Autofilled. Check fields.',
      });
    } catch (caught) {
      setBanner({
        tone: 'error',
        title: 'Autofill failed',
        text: errorMessage(caught),
      });
    } finally {
      setAnalyzingLinks(false);
    }
  };

  const exportData = async () => {
    try {
      const data = await exportAllData();
      downloadJson(data);
      setBanner({ tone: 'success', text: 'Export downloaded.' });
    } catch (caught) {
      setBanner({ tone: 'error', text: errorMessage(caught) });
    }
  };

  const importData = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      setPendingImport({ name: file.name, data: parsed });
    } catch (caught) {
      setBanner({ tone: 'error', text: errorMessage(caught) });
    }
  };

  const confirmImportData = async () => {
    if (!pendingImport) return;
    setImportingData(true);
    try {
      await importAllData(pendingImport.data);
      await loadAll();
      setPendingImport(null);
      setBanner({
        tone: 'success',
        text: 'Import complete.',
      });
    } catch (caught) {
      setBanner({ tone: 'error', text: errorMessage(caught) });
    } finally {
      setImportingData(false);
    }
  };

  const deleteAll = async () => {
    await clearAllData();
    await loadAll();
    setBanner({
      tone: 'warn',
      text: 'All data deleted.',
    });
  };

  const clearHistoryData = async () => {
    try {
      await clearHistory();
      setHistoryEntries([]);
      setBanner({ tone: 'success', text: 'History cleared.' });
    } catch (caught) {
      setBanner({ tone: 'error', text: errorMessage(caught) });
    }
  };

  const saveSettingsDraft = async (nextSettings: Settings, apiKey: string) => {
    if (!settings) return;
    await saveSettings(nextSettings);
    if (apiKey) await setApiKey(apiKey);
    setSettings(nextSettings);
    setKeyStatus(await getKeyStatus());
  };

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          p: 6,
        }}
      >
        <Stack
          role="status"
          aria-live="polite"
          spacing={1.5}
          sx={{ alignItems: 'center', textAlign: 'center' }}
        >
          <CircularProgress size={32} thickness={4} />
          <Typography sx={{ fontSize: 18, fontWeight: 600 }}>
            Reading local data…
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ maxWidth: 440, lineHeight: 1.65 }}
          >
            Loading your profile and settings from this browser.
          </Typography>
        </Stack>
      </Box>
    );
  }

  const keyReady = keyStatus.hasKey;
  const setupNeeded = !keyReady || !profile?.fullName;
  const setupBody =
    !keyReady && !profile?.fullName
      ? 'Add a model key first, then complete your profile.'
      : !keyReady
        ? 'Add a model key to start generating documents.'
        : 'Add your profile to start generating documents.';

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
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
          <DashboardSidebar tab={tab} onNavigate={changeTab} />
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
          <DashboardSidebar tab={tab} onNavigate={changeTab} />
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
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
              >
                <MenuIcon fontSize="small" />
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
            </Toolbar>
          </AppBar>
        )}

        <Box
          sx={{
            maxWidth: 1200,
            mx: 'auto',
            px: { xs: 3, md: 5 },
            pt: { xs: 3.5, md: 6 },
            pb: 14,
          }}
        >
          <Box sx={{ mb: 4 }}>
            <Typography variant="h1" sx={{ fontSize: { xs: 28, md: 36 } }}>
              {TAB_META[tab].title}
            </Typography>
            <Typography
              variant="body1"
              color="text.secondary"
              sx={{ mt: 1.5, maxWidth: 600, lineHeight: 1.7 }}
            >
              {TAB_META[tab].subtitle}
            </Typography>
          </Box>

          <Stack spacing={2.5}>
            {banner && (
              <Alert
                severity={banner.tone === 'warn' ? 'warning' : banner.tone}
                action={<AlertCloseButton onClose={() => setBanner(null)} />}
              >
                {banner.title && <AlertTitle>{banner.title}</AlertTitle>}
                {banner.text}
              </Alert>
            )}

            {setupNeeded && (
              <Paper
                variant="outlined"
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: 'auto minmax(0, 1fr) auto',
                  },
                  alignItems: 'center',
                  gap: 3,
                  p: { xs: 3.5, sm: 3 },
                  borderRadius: 3,
                  background:
                    'linear-gradient(180deg, #fbfcff 0%, #ffffff 100%)',
                }}
              >
                <Box
                  component="img"
                  src={
                    !keyReady
                      ? '/illustrations/checklist.svg'
                      : '/illustrations/setup-launch.svg'
                  }
                  alt={
                    !keyReady
                      ? 'Checklist illustration'
                      : 'Rocket launch illustration'
                  }
                  sx={{
                    display: 'block',
                    width: 120,
                    height: 96,
                    maxWidth: '100%',
                    objectFit: 'contain',
                    mx: { xs: 'auto', sm: 0 },
                  }}
                />
                <Box sx={{ minWidth: 0, textAlign: { xs: 'center', sm: 'left' } }}>
                  <Typography
                    component="h3"
                    variant="h3"
                    sx={{ fontSize: 18, fontWeight: 600, lineHeight: 1.4 }}
                  >
                    Finish setup
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mt: 0.75, maxWidth: 520, lineHeight: 1.6 }}
                  >
                    {setupBody}
                  </Typography>
                </Box>
                <Stack
                  direction="row"
                  spacing={1.25}
                  useFlexGap
                  sx={{
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: { xs: 'center', sm: 'flex-end' },
                  }}
                >
                  {!keyReady && (
                    <Button
                      size="small"
                      variant="contained"
                      color="primary"
                      onClick={() => changeTab('settings')}
                    >
                      Add model key
                    </Button>
                  )}
                  {!profile?.fullName && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="primary"
                      onClick={goToProfileDetails}
                    >
                      Profile
                    </Button>
                  )}
                </Stack>
              </Paper>
            )}
          </Stack>

          <Box component="main" sx={{ mt: 4 }}>
            {tab === 'profile' && profileDraft && (
              <ProfileSection
                draft={profileDraft}
                completeness={completeness}
                importing={importing}
                analyzingLinks={analyzingLinks}
                hasKey={keyReady}
                onChange={setProfileDraft}
                onImportPdf={(file) => void importPdf(file)}
                onImportLinks={(links) => void importProfileLinks(links)}
              />
            )}

            {tab === 'history' && profile && (
              <HistorySection
                profile={profile}
                documents={documents}
                history={historyEntries}
                onClearHistory={() => void clearHistoryData()}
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

      <Dialog
        open={Boolean(pendingImport)}
        onClose={() => {
          if (!importingData) setPendingImport(null);
        }}
        maxWidth="xs"
        fullWidth
        aria-labelledby="import-data-dialog-title"
      >
        <DialogTitle id="import-data-dialog-title">
          Import local data?
        </DialogTitle>
        <DialogContent>
          <DialogContentText
            sx={{ fontSize: 14, lineHeight: 1.6, color: 'text.secondary' }}
          >
            {pendingImport
              ? `Replace your current profile, settings, saved documents, and history with "${pendingImport.name}"? Anything not contained in this file will be overwritten. The API key is not included.`
              : ''}
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={() => setPendingImport(null)}
            disabled={importingData}
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            color="primary"
            onClick={() => void confirmImportData()}
            disabled={importingData}
          >
            {importingData ? 'Working…' : 'Import data'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
