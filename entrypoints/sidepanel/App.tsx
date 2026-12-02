import { useCallback, useEffect, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import {
  Alert,
  Badge,
  Button,
  Card,
  Chip,
  Disclosure,
  EmptyState,
  Field,
  IconButton,
  Input,
  ScoreBar,
  Spinner,
  Tabs,
  Textarea,
} from '../../src/ui/components';
import {
  AutoAwesomeIcon,
  CheckIcon,
  ContentCopyIcon,
  DownloadIcon,
  EditIcon,
  HomeIcon,
  OpenInNewIcon,
  RefreshIcon,
  SendIcon,
  VisibilityIcon,
} from '../../src/ui/icons';
import { CvPreview, LetterPreview } from '../../src/ui/previews';
import { ConfirmDialog } from '../../src/ui/ConfirmDialog';
import {
  KNOWN_ATS,
  PLATFORM_LABELS,
  isSupportedPlatform,
  platformFromUrl,
} from '../../src/lib/constants';
import { findDuplicate } from '../../src/lib/dedupe';
import { detectLanguage } from '../../src/lib/language';
import {
  errorMessage,
  type GenerateResult,
  type RuntimeResponse,
} from '../../src/lib/messages';
import {
  buildCoverLetterPdf,
  buildCvPdf,
  downloadPdf,
  openPdf,
  type PdfResult,
} from '../../src/lib/pdf';
import { scoreJob } from '../../src/lib/scoring';
import {
  countAppliedToday,
  getApplications,
  getCvForJob,
  getJobs,
  getKeyStatus,
  getProfile,
  getSettings,
  saveCvVersion,
  upsertApplication,
  upsertJob,
} from '../../src/lib/storage';
import {
  delay,
  getActiveTab,
  openDashboard,
  pingTab,
  sendToTab,
  type ActiveTab,
} from '../../src/lib/tabs';
import type {
  Application,
  ApplicationStatus,
  CvVersion,
  FillReport,
  Job,
  Profile,
  ScoreResult,
  Settings,
} from '../../src/lib/types';
import { formatDate, hashId, safeHostname, uid } from '../../src/lib/util';

interface PdfBundle {
  cv: PdfResult;
  letter: PdfResult;
}

function letterText(letter: CvVersion['coverLetter']): string {
  return [letter.greeting, ...letter.paragraphs, letter.closing]
    .filter(Boolean)
    .join('\n\n');
}

function atsLabel(url: string): string | null {
  try {
    const parsed = new URL(url);
    for (const { host, label } of KNOWN_ATS) {
      if (host.test(parsed.hostname)) return label;
    }
  } catch {
    // Ignore malformed URLs.
  }
  return null;
}

function statusTone(
  status: ApplicationStatus | undefined,
): 'neutral' | 'accent' | 'good' | 'warn' | 'bad' {
  switch (status) {
    case 'applied':
    case 'interview':
    case 'offer':
      return 'good';
    case 'ready':
      return 'neutral';
    case 'external':
      return 'warn';
    case 'failed':
    case 'rejected':
      return 'bad';
    default:
      return 'neutral';
  }
}

export function App() {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [score, setScore] = useState<ScoreResult | null>(null);
  const [cv, setCv] = useState<CvVersion | null>(null);
  const [application, setApplication] = useState<Application | null>(null);
  const [duplicate, setDuplicate] = useState<Application | null>(null);
  const [tabInfo, setTabInfo] = useState<ActiveTab | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<'cv' | 'letter' | 'fill' | 'manual'>('cv');
  const [previewMode, setPreviewMode] = useState(false);
  const [fill, setFill] = useState<FillReport | null>(null);
  const [external, setExternal] = useState<{ label: string; url: string } | null>(
    null,
  );
  const [hasKey, setHasKey] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [reload, setReload] = useState(0);
  const [appliedToday, setAppliedToday] = useState(0);
  const [manual, setManual] = useState({
    title: '',
    company: '',
    description: '',
  });
  const [confirmDuplicateOpen, setConfirmDuplicateOpen] = useState(false);

  const jobIdRef = useRef<string | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    busyRef.current = busy !== null || detecting;
  }, [busy, detecting]);

  const loadBasics = useCallback(async () => {
    const [nextProfile, nextSettings, keyStatus] = await Promise.all([
      getProfile(),
      getSettings(),
      getKeyStatus(),
    ]);
    setProfile(nextProfile);
    setSettings(nextSettings);
    setHasKey(keyStatus.hasLocal || keyStatus.hasSession);
    setReady(true);
  }, []);

  useEffect(() => {
    void loadBasics();
  }, [loadBasics]);

  useEffect(() => {
    if (!ready) return;
    void countAppliedToday().then(setAppliedToday);
  }, [ready, application?.status, application?.appliedAt]);

  const refresh = useCallback(async () => {
    if (!ready || !profile || !settings) return;
    if (busyRef.current) return;

    setError(null);
    const tab = await getActiveTab();
    setTabInfo(tab);

    if (!tab) {
      setJob(null);
      setScore(null);
      setCv(null);
      setApplication(null);
      jobIdRef.current = null;
      return;
    }

    if (!isSupportedPlatform(tab.url)) {
      setJob(null);
      setScore(null);
      setCv(null);
      setApplication(null);
      jobIdRef.current = null;
      return;
    }

    setDetecting(true);
    try {
      const context = await sendToTab(tab.id, { type: 'GET_JOB' }, 25_000);
      const id = hashId('job', context.url);
      const existing = (await getJobs()).find(
        (item) => item.id === id || item.url === context.url,
      );

      const base: Job = {
        id,
        platform: context.platform,
        url: context.url,
        title: context.title,
        company: context.company,
        location: context.location,
        salary: context.salary,
        description: context.description,
        employmentType: context.employmentType,
        postedAt: context.postedAt,
        language: context.language ?? detectLanguage(context.description),
        status: existing?.status ?? 'shortlisted',
        capturedAt: existing?.capturedAt ?? Date.now(),
        sourceSearchId: existing?.sourceSearchId,
      };

      const result = scoreJob(profile, base, settings);
      const saved: Job = {
        ...base,
        score: result.score,
        matchedSkills: result.matchedSkills,
        missingSkills: result.missingSkills,
        reasons: result.reasons,
      };

      await upsertJob(saved);

      if (jobIdRef.current !== saved.id) {
        jobIdRef.current = saved.id;
        setFill(null);
        setExternal(null);
        setDirty(false);
        setPreviewMode(false);
        setView('cv');
      }

      setJob(saved);
      setScore(result);

      const [version, applications] = await Promise.all([
        getCvForJob(id),
        getApplications(),
      ]);
      setCv(version);
      setApplication(applications.find((item) => item.jobId === id) ?? null);
      setDuplicate(
        findDuplicate(
          saved,
          applications.filter((item) => item.jobId !== id),
        ) ?? null,
      );
    } catch (caught) {
      setJob(null);
      setScore(null);
      setCv(null);
      setApplication(null);
      setError(errorMessage(caught));
    } finally {
      setDetecting(false);
    }
  }, [ready, profile, settings]);

  useEffect(() => {
    if (ready) void refresh();
  }, [ready, refresh, reload]);

  useEffect(() => {
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setReload((value) => value + 1), 450);
    };

    const onActivated = () => schedule();
    const onUpdated = (
      _tabId: number,
      changeInfo: { status?: string; url?: string },
    ) => {
      if (changeInfo.url) schedule();
      else if (changeInfo.status === 'complete' && !jobIdRef.current) schedule();
    };

    browser.tabs.onActivated.addListener(onActivated);
    browser.tabs.onUpdated.addListener(onUpdated);

    return () => {
      window.clearTimeout(timer);
      browser.tabs.onActivated.removeListener(onActivated);
      browser.tabs.onUpdated.removeListener(onUpdated);
    };
  }, []);

  useEffect(() => {
    const listener = (
      changes: Record<string, { newValue?: unknown }>,
      area: string,
    ) => {
      if (area === 'local') {
        if (changes['ap.profile']?.newValue) {
          setProfile(changes['ap.profile'].newValue as Profile);
        }
        if (changes['ap.settings']?.newValue) {
          setSettings(changes['ap.settings'].newValue as Settings);
        }
      }
      if ('ap.llmKey' in changes || 'ap.llmKeySession' in changes) {
        void getKeyStatus().then((status) =>
          setHasKey(status.hasLocal || status.hasSession),
        );
      }
    };

    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
  }, []);

  const missingCore = Boolean(
    profile && (!profile.fullName.trim() || !profile.email.trim() || profile.experience.length === 0),
  );

  const capReached = Boolean(
    settings && appliedToday >= settings.dailyCap,
  );

  const patchCv = (patch: Partial<CvVersion>) => {
    if (!cv) return;
    setCv({ ...cv, ...patch });
    setDirty(true);
  };

  const updateBullet = (experienceId: string, index: number, value: string) => {
    if (!cv) return;
    setCv({
      ...cv,
      experience: cv.experience.map((item) => {
        if (item.id !== experienceId) return item;
        return {
          ...item,
          bullets: item.bullets.map((bullet, bulletIndex) =>
            bulletIndex === index ? value : bullet,
          ),
        };
      }),
    });
    setDirty(true);
  };

  const persistEdits = async (): Promise<CvVersion | null> => {
    if (!cv) return null;
    const next: CvVersion = {
      ...cv,
      updatedAt: Date.now(),
      edited: true,
      skills: cv.skills.map((skill) => skill.trim()).filter(Boolean),
      experience: cv.experience.map((item) => ({
        ...item,
        bullets: item.bullets.map((bullet) => bullet.trim()).filter(Boolean),
      })),
      coverLetter: {
        ...cv.coverLetter,
        fullText: letterText(cv.coverLetter),
      },
    };
    await saveCvVersion(next);
    setCv(next);
    setDirty(false);
    return next;
  };

  const buildPdfsFor = (version: CvVersion): PdfBundle | null => {
    if (!profile || !job) return null;
    try {
      return {
        cv: buildCvPdf(profile, version, job),
        letter: buildCoverLetterPdf(profile, version, job),
      };
    } catch (caught) {
      setError(errorMessage(caught));
      return null;
    }
  };

  const tailor = async () => {
    if (!profile || !settings || !job) return;
    if (!hasKey) {
      setError('Add a model key in Settings before tailoring.');
      return;
    }
    if (missingCore) {
      setError(
        'Your master profile needs a full name, email, and at least one work experience before tailoring.',
      );
      return;
    }

    setBusy('tailoring');
    setError(null);
    setNotice(null);

    try {
      const response = (await browser.runtime.sendMessage({
        type: 'LLM_GENERATE',
        profile,
        job,
        languageMode: settings.languageMode,
      })) as RuntimeResponse<GenerateResult>;

      if (!response.ok) throw new Error(response.error);
      const docs = response.data.docs;
      const now = Date.now();

      const next: CvVersion = {
        id: cv?.id ?? uid('cv'),
        jobId: job.id,
        createdAt: cv?.createdAt ?? now,
        updatedAt: now,
        language: docs.language,
        headline: docs.headline,
        summary: docs.summary,
        experience: docs.experience,
        skills: docs.skills,
        matchedKeywords: docs.matchedKeywords,
        gaps: docs.gaps,
        coverLetter: docs.coverLetter,
        warnings: docs.warnings,
        edited: false,
      };

      await saveCvVersion(next);
      setCv(next);
      setDirty(false);
      setPreviewMode(false);
      setView('cv');

      const nextApplication: Application = {
        id: application?.id ?? `app_${job.id}`,
        jobId: job.id,
        job,
        cvVersionId: next.id,
        status: application?.status ?? 'ready',
        createdAt: application?.createdAt ?? now,
        appliedAt: application?.appliedAt,
        notes: application?.notes,
        fillReport: application?.fillReport,
        duplicateOf: duplicate?.id,
      };
      await upsertApplication(nextApplication);
      setApplication(nextApplication);

      setNotice(
        `Tailored in ${docs.language.toUpperCase()} with ${response.data.model}. Review every bullet before applying.`,
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const downloadDocument = async (kind: 'cv' | 'letter') => {
    if (!profile || !job || !cv) return;
    setBusy('pdf');
    try {
      const version = (await persistEdits()) ?? cv;
      const pdf =
        kind === 'cv'
          ? buildCvPdf(profile, version, job)
          : buildCoverLetterPdf(profile, version, job);
      downloadPdf(pdf);
      setNotice(`Downloaded ${pdf.fileName}`);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const previewDocument = async (kind: 'cv' | 'letter') => {
    if (!profile || !job || !cv) return;
    setBusy('pdf');
    try {
      const version = (await persistEdits()) ?? cv;
      const pdf =
        kind === 'cv'
          ? buildCvPdf(profile, version, job)
          : buildCoverLetterPdf(profile, version, job);
      openPdf(pdf);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const recordStatus = async (
    status: ApplicationStatus,
    versionId?: string,
    reportOverride?: FillReport,
  ): Promise<Application | null> => {
    if (!job) return null;
    const now = Date.now();
    const base: Application =
      application ?? {
        id: `app_${job.id}`,
        jobId: job.id,
        job,
        cvVersionId: versionId ?? cv?.id ?? '',
        status: 'draft',
        createdAt: now,
      };

    const next: Application = {
      ...base,
      job,
      status:
        status === 'ready' &&
        ['applied', 'interview', 'offer', 'external'].includes(base.status)
          ? base.status
          : status,
      cvVersionId: versionId ?? cv?.id ?? base.cvVersionId,
      appliedAt:
        status === 'applied' ? base.appliedAt ?? now : base.appliedAt,
      fillReport: reportOverride ?? fill ?? base.fillReport,
    };

    await upsertApplication(next);
    setApplication(next);
    setAppliedToday(await countAppliedToday());
    return next;
  };

  const fillOnTab = async (
    targetTabId: number,
    pdfs: PdfBundle,
    version: CvVersion,
  ) => {
    if (!profile || !settings) return;

    const report = await sendToTab(
      targetTabId,
      {
        type: 'FILL_FORM',
        payload: {
          profile,
          settings,
          documents: {
            cv: { base64: pdfs.cv.base64, fileName: pdfs.cv.fileName },
            coverLetter: {
              base64: pdfs.letter.base64,
              fileName: pdfs.letter.fileName,
            },
          },
          coverLetterText: version.coverLetter.fullText,
        },
      },
      30_000,
    );

    setFill(report);
    setView('fill');
    await recordStatus('ready', version.id, report);

    if (report.externalAts) {
      setExternal({
        label: report.externalAts,
        url: tabInfo?.url ?? '',
      });
    }

    setNotice(
      report.files.length > 0
        ? 'Form filled and documents attached. Review everything, then click Submit yourself.'
        : 'Form filled. Review the fields, then click Submit yourself.',
    );
  };

  const startApply = async (skipDuplicateCheck = false) => {
    if (!profile || !settings || !job || !cv || !tabInfo) return;
    if (capReached) {
      setError(
        `Daily cap reached (${appliedToday}/${settings.dailyCap}). Raise it in Settings or continue tomorrow.`,
      );
      return;
    }
    if (duplicate && !skipDuplicateCheck) {
      setConfirmDuplicateOpen(true);
      return;
    }

    setBusy('apply');
    setError(null);
    setNotice(null);
    setFill(null);
    setExternal(null);

    try {
      const version = (await persistEdits()) ?? cv;
      const pdfs = buildPdfsFor(version);
      if (!pdfs) throw new Error('Could not build the PDF documents.');

      const result = await sendToTab(
        tabInfo.id,
        { type: 'FIND_APPLY', click: true },
        20_000,
      );

      if (!result.found) {
        setNotice(result.message);
        setView('fill');
        return;
      }
      if (!result.clicked) {
        setNotice(result.message);
        return;
      }

      await delay(2200);

      let target: ActiveTab = tabInfo;
      try {
        const current = await browser.tabs.get(tabInfo.id);
        if (current.url && current.id) {
          target = {
            id: current.id,
            url: current.url,
            title: current.title ?? '',
          };
        }
      } catch {
        // Keep the original target.
      }

      const active = await getActiveTab();

      try {
        const allTabs = await browser.tabs.query({});
        const spawned = allTabs.find(
          (item) =>
            item.openerTabId === tabInfo.id &&
            item.id &&
            item.id !== target.id &&
            item.url &&
            item.url !== tabInfo.url,
        );
        if (spawned?.id && spawned.url) {
          target = {
            id: spawned.id,
            url: spawned.url,
            title: spawned.title ?? '',
          };
        }
      } catch {
        // Tab enumeration is best effort.
      }

      if (active && active.id !== target.id) {
        let openedByJob = false;
        try {
          const activeTab = await browser.tabs.get(active.id);
          openedByJob = activeTab.openerTabId === tabInfo.id;
        } catch {
          openedByJob = false;
        }

        const looksLikeApply =
          Boolean(atsLabel(active.url)) ||
          /apply|lamar|application|review|career/i.test(active.url);

        let differentHost = false;
        try {
          differentHost =
            new URL(active.url).hostname !== new URL(job.url).hostname;
        } catch {
          differentHost = false;
        }

        if (openedByJob || looksLikeApply || differentHost) target = active;
      }
      setTabInfo(target);

      if (platformFromUrl(target.url) === 'generic' && target.url !== job.url) {
        const label = atsLabel(target.url) ?? safeHostname(target.url);
        setExternal({ label, url: target.url });
        await recordStatus('external', version.id);
        setView('fill');
        setNotice(
          `Handed off to ${label}. Your documents are saved; finish the application on their site, then mark it as submitted.`,
        );
        return;
      }

      let readyToFill = false;
      for (let attempt = 0; attempt < 12; attempt++) {
        if (await pingTab(target.id)) {
          readyToFill = true;
          break;
        }
        await delay(1000);
      }

      if (!readyToFill) {
        setNotice(
          'The application page did not finish loading. Wait for it, then click "Fill this form".',
        );
        setView('fill');
        return;
      }

      await fillOnTab(target.id, pdfs, version);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const manualFill = async () => {
    if (!profile || !job || !cv || !tabInfo) return;
    setBusy('fill');
    setError(null);
    try {
      const version = (await persistEdits()) ?? cv;
      const pdfs = buildPdfsFor(version);
      if (!pdfs) throw new Error('Could not build the PDF documents.');
      await fillOnTab(tabInfo.id, pdfs, version);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const markApplied = async () => {
    const next = await recordStatus('applied');
    if (next) setNotice('Application recorded as submitted. Good luck.');
  };

  const captureManual = async () => {
    if (!profile || !settings) return;
    const description = manual.description.trim();
    if (manual.title.trim().length < 2 || description.length < 80) {
      setError('Add a job title and at least a few sentences of description.');
      return;
    }

    const url = tabInfo?.url ?? `manual://${Date.now()}`;
    const title = manual.title.trim();
    const company = manual.company.trim();
    const id = hashId('job', `${url}::${title}`);

    const base: Job = {
      id,
      platform: platformFromUrl(url),
      url,
      title,
      company,
      description,
      language: detectLanguage(description),
      status: 'shortlisted',
      capturedAt: Date.now(),
    };

    const result = scoreJob(profile, base, settings);
    const saved: Job = {
      ...base,
      score: result.score,
      matchedSkills: result.matchedSkills,
      missingSkills: result.missingSkills,
      reasons: result.reasons,
    };

    await upsertJob(saved);
    jobIdRef.current = id;
    setJob(saved);
    setScore(result);
    setCv(null);
    setApplication(null);
    setDuplicate(null);
    setFill(null);
    setExternal(null);
    setView('cv');
    setNotice('Job captured manually. You can tailor documents now.');
  };

  const copyLetter = async () => {
    if (!cv) return;
    try {
      await navigator.clipboard.writeText(letterText(cv.coverLetter));
      setNotice('Cover letter copied to clipboard.');
    } catch {
      setError('Clipboard access was blocked. Select the text and copy it manually.');
    }
  };

  const busyLabel =
    busy === 'tailoring'
      ? 'Tailoring your CV and cover letter…'
      : busy === 'apply'
        ? 'Opening and filling the application…'
        : busy === 'fill'
          ? 'Filling the form…'
          : busy === 'pdf'
            ? 'Building the PDF…'
            : null;

  const tabs = [
    { id: 'cv' as const, label: 'CV' },
    { id: 'letter' as const, label: 'Letter' },
    { id: 'fill' as const, label: 'Form', badge: fill ? 1 : undefined },
  ];

  const wordCount = cv ? letterText(cv.coverLetter).split(/\s+/).filter(Boolean).length : 0;
  const jobForView = job && profile && settings ? job : null;

  return (
    <div className="app-shell sidepanel-shell">
      <AppBar
        position="sticky"
        color="inherit"
        elevation={0}
        sx={{
          mx: -2,
          mb: 2,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'rgba(255, 255, 255, 0.94)',
          backdropFilter: 'blur(12px)',
        }}
      >
        <Toolbar variant="dense" sx={{ minHeight: 56, px: 2, gap: 1 }}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ mr: 'auto', alignItems: 'center' }}
          >
            <Avatar
              variant="rounded"
              src="/icon/32.png"
              alt="ApplyPilot"
              sx={{ width: 26, height: 26, bgcolor: '#0a1317' }}
            >
              A
            </Avatar>
            <Box>
              <Typography
                sx={{ fontSize: 16, fontWeight: 700, lineHeight: 1.2 }}
              >
                ApplyPilot
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', fontSize: 10 }}
              >
                Job copilot
              </Typography>
            </Box>
          </Stack>
          <IconButton
            label="Open dashboard"
            onClick={() => void openDashboard()}
          >
            <HomeIcon />
          </IconButton>
          <IconButton
            label="Refresh this job"
            onClick={() => setReload((value) => value + 1)}
          >
            <RefreshIcon />
          </IconButton>
        </Toolbar>
      </AppBar>

      {!ready && (
        <div className="row mt-3">
          <Spinner label="Loading your profile…" />
        </div>
      )}

      {ready && (!hasKey || missingCore) && (
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 1.5,
            bgcolor: 'grey.50',
          }}
        >
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Finish setup
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {missingCore && !hasKey
                ? 'Add your profile and a model key.'
                : missingCore
                  ? 'Add your name, email, and one role.'
                  : 'Add a model key to start tailoring.'}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            {missingCore && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void openDashboard('profile')}
              >
                Profile
              </Button>
            )}
            {!hasKey && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => void openDashboard('settings')}
              >
                Add key
              </Button>
            )}
          </Stack>
        </Paper>
      )}

      {capReached && settings && (
        <Alert tone="warn" title="Daily cap reached">
          {appliedToday} of {settings.dailyCap} applications today. You can still
          tailor and download documents.
        </Alert>
      )}

      {duplicate && (
        <Alert
          tone="warn"
          title="Possible duplicate"
          action={
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void openDashboard('applications')}
            >
              History
            </Button>
          }
        >
          You already applied to {duplicate.job.company} for a similar role on{' '}
          {formatDate(duplicate.appliedAt ?? duplicate.createdAt)} (
          {PLATFORM_LABELS[duplicate.job.platform]}).
        </Alert>
      )}

      {error && (
        <Alert
          tone="error"
          title="Something went wrong"
          action={
            <Button size="sm" variant="ghost" onClick={() => setError(null)}>
              Dismiss
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {notice && (
        <Alert
          tone="info"
          action={
            <Button size="sm" variant="ghost" onClick={() => setNotice(null)}>
              Dismiss
            </Button>
          }
        >
          {notice}
        </Alert>
      )}

      {busyLabel && (
        <div className="row">
          <Spinner label={busyLabel} />
        </div>
      )}

      {ready && detecting && !jobForView && (
        <div className="row">
          <Spinner label="Reading this page…" />
        </div>
      )}

      {ready && !jobForView && view === 'manual' && (
        <Card
          title="Capture a job"
          subtitle="Paste the description; tailoring needs it."
          actions={
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setView('cv')}
            >
              Back
            </Button>
          }
        >
          <div className="stack">
            <Field label="Job title">
              <Input
                value={manual.title}
                onChange={(event) =>
                  setManual({ ...manual, title: event.target.value })
                }
                placeholder="Senior Backend Engineer"
              />
            </Field>
            <Field label="Company">
              <Input
                value={manual.company}
                onChange={(event) =>
                  setManual({ ...manual, company: event.target.value })
                }
                placeholder="Acme Indonesia"
              />
            </Field>
            <Field label="Description">
              <Textarea
                rows={9}
                value={manual.description}
                onChange={(event) =>
                  setManual({ ...manual, description: event.target.value })
                }
                placeholder="Paste the full job description…"
              />
            </Field>
            <Button variant="primary" onClick={() => void captureManual()}>
              Capture job
            </Button>
          </div>
        </Card>
      )}

      {ready && !jobForView && view !== 'manual' && (
        <>
          {!tabInfo && (
            <EmptyState
              title="Open a job page"
              body="Choose a role on JobStreet, Glints, LinkedIn, Kalibrr, or Indeed. The panel reads it automatically."
              illustrationSrc="/illustrations/job-search.webp"
              illustrationAlt="Person searching for jobs"
              illustrationMaxWidth={180}
              action={
                <Button variant="primary" onClick={() => void openDashboard()}>
                  Dashboard
                </Button>
              }
            />
          )}

          {tabInfo && !isSupportedPlatform(tabInfo.url) && (
            <EmptyState
              title="No job detected"
              body="Open a role on a supported board, or capture this one manually."
              illustrationSrc="/illustrations/job-search.webp"
              illustrationAlt="Person searching for jobs"
              illustrationMaxWidth={180}
              action={
                <>
                  <Button variant="primary" onClick={() => setView('manual')}>
                    Capture manually
                  </Button>
                  <Button variant="ghost" onClick={() => void openDashboard()}>
                    Dashboard
                  </Button>
                </>
              }
            />
          )}

          {tabInfo && isSupportedPlatform(tabInfo.url) && (
            <EmptyState
              title="Waiting for this page"
              body="Reload the page, then try again."
              action={
                <>
                  <Button onClick={() => setReload((value) => value + 1)}>
                    Retry
                  </Button>
                  <Button variant="ghost" onClick={() => setView('manual')}>
                    Capture manually
                  </Button>
                </>
              }
            />
          )}
        </>
      )}

      {jobForView && profile && settings && (
        <>
          <Box
            component="section"
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1.25,
              pb: 2.5,
              borderBottom: 1,
              borderColor: 'divider',
            }}
          >
            <Stack direction="row" spacing={1}>
              <Badge tone="neutral">
                {PLATFORM_LABELS[jobForView.platform]}
              </Badge>
              {application && (
                <Badge tone={statusTone(application.status)}>
                  {application.status}
                </Badge>
              )}
            </Stack>

            <Box>
              <Typography
                variant="h2"
                sx={{ fontSize: 24, fontWeight: 500, lineHeight: 1.25 }}
              >
                {jobForView.title}
              </Typography>
              <Typography
                variant="body2"
                sx={{ fontWeight: 700, mt: 0.25 }}
              >
                {jobForView.company || 'Company not detected'}
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mt: 0.5 }}
              >
                {[jobForView.location, jobForView.salary]
                  .filter(Boolean)
                  .join(' · ') || 'Location not listed'}
              </Typography>
            </Box>

            {score && (
              <>
                <Stack
                  direction="row"
                  spacing={1.5}
                  sx={{ alignItems: 'center' }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      fontWeight: 700,
                      color: 'text.secondary',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Fit score
                  </Typography>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <ScoreBar score={score.score} />
                  </Box>
                </Stack>

                <Stack
                  direction="row"
                  spacing={0.75}
                  useFlexGap
                  sx={{ flexWrap: 'wrap' }}
                >
                  {score.matchedSkills.slice(0, 6).map((skill) => (
                    <Chip key={skill} tone="match">
                      {skill}
                    </Chip>
                  ))}
                  {score.missingSkills.slice(0, 4).map((skill) => (
                    <Chip key={skill} tone="miss">
                      {skill}
                    </Chip>
                  ))}
                </Stack>

                <Disclosure title="Why this score">
                  <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                    {score.reasons.map((reason) => (
                      <Typography
                        key={reason}
                        component="li"
                        variant="caption"
                        color="text.secondary"
                      >
                        {reason}
                      </Typography>
                    ))}
                  </Box>
                </Disclosure>
              </>
            )}
          </Box>

          <div className="sp-actions">
            {!cv && (
              <Button
                variant="primary"
                startIcon={<AutoAwesomeIcon />}
                onClick={() => void tailor()}
                disabled={Boolean(busy) || detecting || !hasKey}
              >
                Tailor documents
              </Button>
            )}
            {cv && (
              <Button
                variant="buy"
                startIcon={<SendIcon />}
                onClick={() => void startApply()}
                disabled={Boolean(busy) || detecting || capReached}
              >
                {application?.status === 'applied'
                  ? 'Fill again'
                  : 'Fill application'}
              </Button>
            )}
            {cv && (
              <Button
                variant="ghost"
                onClick={() => void tailor()}
                disabled={Boolean(busy) || detecting || !hasKey}
              >
                Re-tailor
              </Button>
            )}
            {cv && (
              <Button
                variant="ghost"
                startIcon={<DownloadIcon />}
                onClick={() => void downloadDocument('cv')}
                disabled={Boolean(busy)}
              >
                Download CV
              </Button>
            )}
          </div>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', mt: -1, mb: 1.5 }}
          >
            {cv
              ? 'Fills the form and attaches your CV. Never submits.'
              : 'Uses only the facts in your profile.'}
          </Typography>

          {external && (
            <Alert
              tone="warn"
              title={`Handed off to ${external.label}`}
              action={
                <Button
                  size="sm"
                  startIcon={<OpenInNewIcon />}
                  onClick={() => {
                    if (external.url) void browser.tabs.create({ url: external.url });
                  }}
                >
                  Open site
                </Button>
              }
            >
              ApplyPilot does not fill unknown external ATS forms. Your documents
              are saved and ready to upload.
            </Alert>
          )}

          {cv && (
            <>
              <Tabs
                tabs={tabs}
                value={view === 'manual' ? 'cv' : view}
                onChange={(next) => {
                  setView(next);
                  setPreviewMode(false);
                }}
              />

              {view === 'cv' && (
                <Card
                  title="CV draft"
                  subtitle={cv.language === 'id' ? 'Bahasa Indonesia' : 'English'}
                  actions={
                    <>
                      <IconButton
                        label={previewMode ? 'Edit' : 'Preview'}
                        onClick={() => setPreviewMode((value) => !value)}
                      >
                        {previewMode ? (
                          <EditIcon fontSize="small" />
                        ) : (
                          <VisibilityIcon fontSize="small" />
                        )}
                      </IconButton>
                      <IconButton
                        label="Open PDF"
                        onClick={() => void previewDocument('cv')}
                      >
                        <OpenInNewIcon fontSize="small" />
                      </IconButton>
                    </>
                  }
                >
                  {cv.warnings.length > 0 && (
                    <Alert tone="warn" title="Review notes">
                      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                        {cv.warnings.map((warning) => (
                          <Typography
                            key={warning}
                            component="li"
                            variant="caption"
                          >
                            {warning}
                          </Typography>
                        ))}
                      </Box>
                    </Alert>
                  )}

                  {previewMode ? (
                    <div className="preview-box">
                      <CvPreview profile={profile} version={cv} />
                    </div>
                  ) : (
                    <div className="stack">
                      <Field label="Headline">
                        <Input
                          value={cv.headline}
                          onChange={(event) =>
                            patchCv({ headline: event.target.value })
                          }
                        />
                      </Field>
                      <Field label="Summary">
                        <Textarea
                          rows={5}
                          className="auto-grow"
                          value={cv.summary}
                          onChange={(event) =>
                            patchCv({ summary: event.target.value })
                          }
                        />
                      </Field>

                      <Box
                        sx={{
                          pt: 2,
                          borderTop: 1,
                          borderColor: 'divider',
                        }}
                      >
                        <Typography
                          variant="overline"
                          sx={{
                            fontWeight: 700,
                            color: 'text.secondary',
                            lineHeight: 1.5,
                          }}
                        >
                          Skills
                        </Typography>
                        <Stack
                          direction="row"
                          spacing={0.75}
                          useFlexGap
                          sx={{ flexWrap: 'wrap' }}
                        >
                          {cv.skills.map((skill) => (
                            <Chip key={skill}>{skill}</Chip>
                          ))}
                        </Stack>
                        {cv.gaps.length > 0 && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ display: 'block', mt: 0.75 }}
                          >
                            Gaps from the JD: {cv.gaps.join(', ')}
                          </Typography>
                        )}
                      </Box>

                      {profile.experience.map((experience) => {
                        const tailored = cv.experience.find(
                          (item) => item.id === experience.id,
                        );
                        if (!tailored) return null;
                        return (
                          <Box
                            key={experience.id}
                            sx={{
                              pt: 2,
                              borderTop: 1,
                              borderColor: 'divider',
                            }}
                          >
                            <Typography
                              variant="overline"
                              sx={{
                                fontWeight: 700,
                                color: 'text.secondary',
                                lineHeight: 1.5,
                              }}
                            >
                              {experience.title} · {experience.company}
                            </Typography>
                            <Stack spacing={1} sx={{ mt: 0.5 }}>
                              {tailored.bullets.map((bullet, index) => (
                                <Stack
                                  key={index}
                                  direction="row"
                                  spacing={1}
                                  sx={{ alignItems: 'flex-start' }}
                                >
                                  <Typography
                                    sx={{
                                      color: 'text.disabled',
                                      lineHeight: 2.5,
                                    }}
                                  >
                                    •
                                  </Typography>
                                  <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Textarea
                                      className="auto-grow"
                                      value={bullet}
                                      onChange={(event) =>
                                        updateBullet(
                                          experience.id,
                                          index,
                                          event.target.value,
                                        )
                                      }
                                    />
                                  </Box>
                                </Stack>
                              ))}
                            </Stack>
                            <Disclosure title="Original bullets">
                              <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                                {experience.bullets.map((bullet, index) => (
                                  <Typography
                                    key={index}
                                    component="li"
                                    variant="caption"
                                    color="text.secondary"
                                  >
                                    {bullet}
                                  </Typography>
                                ))}
                              </Box>
                            </Disclosure>
                          </Box>
                        );
                      })}

                      {dirty && (
                        <Button
                          variant="primary"
                          onClick={() => void persistEdits()}
                        >
                          Save edits
                        </Button>
                      )}
                    </div>
                  )}
                </Card>
              )}

              {view === 'letter' && (
                <Card
                  title="Cover letter"
                  subtitle={`${wordCount} words`}
                  actions={
                    <>
                      <IconButton
                        label={previewMode ? 'Edit' : 'Preview'}
                        onClick={() => setPreviewMode((value) => !value)}
                      >
                        {previewMode ? (
                          <EditIcon fontSize="small" />
                        ) : (
                          <VisibilityIcon fontSize="small" />
                        )}
                      </IconButton>
                      <IconButton
                        label="Copy cover letter"
                        onClick={() => void copyLetter()}
                      >
                        <ContentCopyIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        label="Open PDF"
                        onClick={() => void previewDocument('letter')}
                      >
                        <OpenInNewIcon fontSize="small" />
                      </IconButton>
                    </>
                  }
                >
                  {previewMode ? (
                    <div className="preview-box">
                      <LetterPreview profile={profile} version={cv} />
                    </div>
                  ) : (
                    <div className="stack">
                      <Field label="Greeting">
                        <Input
                          value={cv.coverLetter.greeting}
                          onChange={(event) =>
                            patchCv({
                              coverLetter: {
                                ...cv.coverLetter,
                                greeting: event.target.value,
                              },
                            })
                          }
                        />
                      </Field>
                      {cv.coverLetter.paragraphs.map((paragraph, index) => (
                        <Field label={`Paragraph ${index + 1}`} key={index}>
                          <Textarea
                            rows={4}
                            className="auto-grow"
                            value={paragraph}
                            onChange={(event) =>
                              patchCv({
                                coverLetter: {
                                  ...cv.coverLetter,
                                  paragraphs: cv.coverLetter.paragraphs.map(
                                    (item, itemIndex) =>
                                      itemIndex === index
                                        ? event.target.value
                                        : item,
                                  ),
                                },
                              })
                            }
                          />
                        </Field>
                      ))}
                      <Field label="Closing">
                        <Textarea
                          rows={3}
                          className="auto-grow"
                          value={cv.coverLetter.closing}
                          onChange={(event) =>
                            patchCv({
                              coverLetter: {
                                ...cv.coverLetter,
                                closing: event.target.value,
                              },
                            })
                          }
                        />
                      </Field>
                      {dirty && (
                        <Button
                          variant="primary"
                          onClick={() => void persistEdits()}
                        >
                          Save edits
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        startIcon={<DownloadIcon />}
                        onClick={() => void downloadDocument('letter')}
                      >
                        Download PDF
                      </Button>
                    </div>
                  )}
                </Card>
              )}

              {view === 'fill' && (
                <Card
                  title="Form"
                  subtitle="Review fields and uploads, then submit on the page."
                >
                  {external && (
                    <Alert
                      tone="warn"
                      title={`External site: ${external.label}`}
                      action={
                        <Button
                          size="sm"
                          onClick={() => {
                            if (external.url) {
                              void browser.tabs.create({ url: external.url });
                            }
                          }}
                        >
                          Open
                        </Button>
                      }
                    >
                      Finish the form on the employer's site. Then mark this
                      application as submitted here.
                    </Alert>
                  )}

                  {!fill && !external && (
                    <EmptyState
                      title="Nothing filled yet"
                      body="If you already clicked Apply yourself, fill the current step here. ApplyPilot will not press Submit."
                      action={
                        <Button
                          variant="primary"
                          onClick={() => void manualFill()}
                          disabled={Boolean(busy) || !tabInfo}
                        >
                          Fill this form
                        </Button>
                      }
                    />
                  )}

                  {fill && (
                    <div className="stack">
                      <div className="row">
                        <Badge tone="good">
                          {fill.filled.length} field
                          {fill.filled.length === 1 ? '' : 's'} filled
                        </Badge>
                        {fill.files.length > 0 && (
                          <Badge tone="good">{fill.files.length} file attached</Badge>
                        )}
                      </div>

                      {fill.warnings.length > 0 && (
                        <Alert tone="warn" title="Check these">
                          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                            {fill.warnings.map((warning) => (
                              <Typography
                                key={warning}
                                component="li"
                                variant="caption"
                              >
                                {warning}
                              </Typography>
                            ))}
                          </Box>
                        </Alert>
                      )}

                      {fill.filled.length > 0 && (
                        <Box>
                          <Typography
                            variant="caption"
                            sx={{ fontWeight: 700, color: 'text.secondary' }}
                          >
                            Filled
                          </Typography>
                          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                            {fill.filled.map((field) => (
                              <Typography
                                key={field}
                                component="li"
                                variant="caption"
                                color="text.secondary"
                              >
                                {field}
                              </Typography>
                            ))}
                          </Box>
                        </Box>
                      )}

                      {fill.files.length > 0 && (
                        <Box>
                          <Typography
                            variant="caption"
                            sx={{ fontWeight: 700, color: 'text.secondary' }}
                          >
                            Files
                          </Typography>
                          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                            {fill.files.map((file) => (
                              <Typography
                                key={file}
                                component="li"
                                variant="caption"
                                color="text.secondary"
                              >
                                {file}
                              </Typography>
                            ))}
                          </Box>
                        </Box>
                      )}

                      {fill.skipped.length > 0 && (
                        <Disclosure
                          title={`Skipped fields (${fill.skipped.length})`}
                        >
                          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                            {fill.skipped.map((field) => (
                              <Typography
                                key={field}
                                component="li"
                                variant="caption"
                                color="text.secondary"
                              >
                                {field}
                              </Typography>
                            ))}
                          </Box>
                        </Disclosure>
                      )}

                      <Alert tone="info" title="Review before submitting">
                        Confirm the fields, uploads, and any screening questions.
                        Then click the platform's Submit button yourself.
                      </Alert>

                      <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{ flexWrap: 'wrap' }}
                      >
                        <Button
                          variant="primary"
                          startIcon={<CheckIcon />}
                          onClick={() => void markApplied()}
                          disabled={Boolean(busy)}
                        >
                          I submitted it
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => void manualFill()}
                          disabled={Boolean(busy) || !tabInfo}
                        >
                          Fill again
                        </Button>
                        <Button
                          variant="ghost"
                          startIcon={<OpenInNewIcon />}
                          onClick={() => void previewDocument('cv')}
                        >
                          Open CV PDF
                        </Button>
                      </Stack>
                    </div>
                  )}

                  {external && (
                    <Stack direction="row" sx={{ mt: 2 }}>
                      <Button
                        variant="primary"
                        startIcon={<CheckIcon />}
                        onClick={() => void markApplied()}
                        disabled={Boolean(busy)}
                      >
                        I submitted it externally
                      </Button>
                    </Stack>
                  )}
                </Card>
              )}
            </>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmDuplicateOpen}
        title="Apply again?"
        body={
          duplicate
            ? `You already applied to ${duplicate.job.company} for a similar role on ${formatDate(
                duplicate.appliedAt ?? duplicate.createdAt,
              )} (${PLATFORM_LABELS[duplicate.job.platform]}). You can continue if this is a different role or a deliberate resubmission.`
            : ''
        }
        confirmLabel="Continue"
        onCancel={() => setConfirmDuplicateOpen(false)}
        onConfirm={() => {
          setConfirmDuplicateOpen(false);
          void startApply(true);
        }}
      />
    </div>
  );
}
