import { useCallback, useEffect, useMemo, useState } from 'react';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { downloadJson } from '~/lib/files';
import { parsedCvToProfile } from '~/lib/llm';
import { errorMessage } from '~/lib/messages';
import { extractPdfText } from '~/lib/pdf-import';
import { profileCompleteness } from '~/lib/profile';
import { sendBackground } from '~/lib/runtime';
import {
  clearAllData,
  exportAllData,
  getApiKey,
  getKeyStatus,
  getProfile,
  getSettings,
  importAllData,
  saveProfile,
  saveSettings,
  setApiKey,
} from '~/lib/storage';
import type { Profile, Settings } from '~/lib/types';
import { Alert, Button, IconButton, LoadingState, SetupNotice } from '~/ui/components';
import { MenuIcon } from '~/ui/icons';
import { DashboardSidebar } from '~/entrypoints/dashboard/components/DashboardSidebar';
import { initialTab, TAB_META, type Tab } from '~/entrypoints/dashboard/navigation';
import { ProfileSection } from '~/entrypoints/dashboard/sections/ProfileSection';
import { SettingsSection } from '~/entrypoints/dashboard/sections/SettingsSection';

interface Banner {
  tone: 'info' | 'success' | 'warn' | 'error';
  title?: string;
  text: string;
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
  const [keyStatus, setKeyStatus] = useState({
    hasLocal: false,
    hasSession: false,
  });
  const [banner, setBanner] = useState<Banner | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [importing, setImporting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [nextProfile, nextSettings, nextKeyStatus] = await Promise.all([
        getProfile(),
        getSettings(),
        getKeyStatus(),
      ]);
      setProfile(nextProfile);
      setProfileDraft(nextProfile);
      setSettings(nextSettings);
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
      const data = await sendBackground({ type: 'LLM_PARSE_CV', text });
      const draft = parsedCvToProfile(data.parsed);
      setProfileDraft(draft);
      changeTab('profile');
      setBanner({
        tone: 'warn',
        title: 'Review the parsed CV',
        text:
          data.parsed.warnings.length > 0
            ? `${data.parsed.warnings.join(' · ')} — check every field, then click Save profile.`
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
        text: `Imported profile and ${result.documents} saved document set${
          result.documents === 1 ? '' : 's'
        }. Re-enter your API key if needed.`,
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

  const saveSettingsDraft = async (nextSettings: Settings, apiKey: string) => {
    if (!settings) return;
    const modeChanged = settings.llm.sessionOnly !== nextSettings.llm.sessionOnly;

    await saveSettings(nextSettings);

    if (apiKey) {
      await setApiKey(apiKey, nextSettings.llm.sessionOnly);
    } else if (modeChanged) {
      const existing = await getApiKey(settings);
      if (existing) {
        await setApiKey(existing, nextSettings.llm.sessionOnly);
      }
    }

    setSettings(nextSettings);
    setKeyStatus(await getKeyStatus());
  };

  if (loading) {
    return (
      <Box className="dashboard-loading">
        <LoadingState
          label="Reading local data…"
          body="Loading your profile and settings from this browser."
        />
      </Box>
    );
  }

  const setupNeeded =
    !profile?.fullName || (!keyStatus.hasLocal && !keyStatus.hasSession);
  const setupBody =
    !profile?.fullName && !keyStatus.hasLocal && !keyStatus.hasSession
      ? 'Add your profile and a model key to start.'
      : !profile?.fullName
        ? 'Add your profile to start generating documents.'
        : 'Add a model key to start generating documents.';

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
            </Toolbar>
          </AppBar>
        )}

        <Box
          sx={{
            maxWidth: 1200,
            mx: 'auto',
            px: { xs: 3, md: 5 },
            pt: { xs: 3.5, md: 6 },
            pb: 10,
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
              <SetupNotice
                title="Finish setup"
                body={setupBody}
                illustrationSrc={
                  !profile?.fullName
                    ? '/illustrations/profile-setup.svg'
                    : '/illustrations/checklist.svg'
                }
                illustrationAlt={
                  !profile?.fullName
                    ? 'Profile setup illustration'
                    : 'Checklist illustration'
                }
                action={
                  <Stack
                    direction="row"
                    spacing={1.25}
                    useFlexGap
                    sx={{ flexWrap: 'wrap' }}
                  >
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
                }
              />
            )}
          </Stack>

          <Box component="main" sx={{ mt: 4 }}>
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
