import { useCallback, useEffect, useRef, useState } from 'react';
import { atsLabelForUrl, platformFromUrl, PLATFORM_LABELS } from '~/lib/constants';
import { coverLetterText } from '~/lib/cover-letter';
import { detectLanguage } from '~/lib/language';
import { errorMessage } from '~/lib/messages';
import {
  buildCoverLetterPdf,
  buildCvPdf,
  downloadPdf,
  openPdf,
  type PdfResult,
} from '~/lib/pdf';
import { sendBackground } from '~/lib/runtime';
import { scoreJobRecord } from '~/lib/scoring';
import {
  countAppliedToday,
  saveCvVersion,
  upsertApplication,
  upsertJob,
} from '~/lib/storage';
import { openDashboard, openTabUrl, sendToTab } from '~/lib/tabs';
import type {
  Application,
  ApplicationStatus,
  CvVersion,
  FillReport,
  Job,
} from '~/lib/types';
import { countWords, formatDate, hashId, safeHostname, uid } from '~/lib/util';
import { Alert, Button, Spinner, Tabs } from '~/ui/components';
import { ConfirmDialog } from '~/ui/ConfirmDialog';
import { OpenInNewIcon } from '~/ui/icons';
import { resolveApplyTarget, waitForTabReady } from '~/entrypoints/sidepanel/apply-target';
import { CvEditorCard } from '~/entrypoints/sidepanel/components/CvEditorCard';
import { FillPanelCard, type ExternalHandoff } from '~/entrypoints/sidepanel/components/FillPanelCard';
import { JobSummary } from '~/entrypoints/sidepanel/components/JobSummary';
import { LetterEditorCard } from '~/entrypoints/sidepanel/components/LetterEditorCard';
import { ManualCaptureCard } from '~/entrypoints/sidepanel/components/ManualCaptureCard';
import { NoJobEmptyState } from '~/entrypoints/sidepanel/components/NoJobEmptyState';
import { SetupBanner } from '~/entrypoints/sidepanel/components/SetupBanner';
import { SidepanelHeader } from '~/entrypoints/sidepanel/components/SidepanelHeader';
import { TailorActions } from '~/entrypoints/sidepanel/components/TailorActions';
import { useActiveJob } from '~/entrypoints/sidepanel/hooks/useActiveJob';
import { useProfileData } from '~/entrypoints/sidepanel/hooks/useProfileData';

interface PdfBundle {
  cv: PdfResult;
  letter: PdfResult;
}

type View = 'cv' | 'letter' | 'fill' | 'manual';

export function App() {
  const { ready, profile, settings, hasKey } = useProfileData();
  const [fill, setFill] = useState<FillReport | null>(null);
  const [external, setExternal] = useState<ExternalHandoff | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<View>('cv');
  const [previewMode, setPreviewMode] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [appliedToday, setAppliedToday] = useState(0);
  const [manual, setManual] = useState({
    title: '',
    company: '',
    description: '',
  });
  const [confirmDuplicateOpen, setConfirmDuplicateOpen] = useState(false);

  const busyRef = useRef(false);

  const onJobSwitch = useCallback(() => {
    setFill(null);
    setExternal(null);
    setDirty(false);
    setPreviewMode(false);
    setView('cv');
  }, []);

  const activeJob = useActiveJob({
    ready,
    profile,
    settings,
    busyRef,
    onJobSwitch,
  });
  const {
    tabInfo,
    setTabInfo,
    job,
    setJob,
    score,
    setScore,
    cv,
    setCv,
    application,
    setApplication,
    duplicate,
    setDuplicate,
    detecting,
    error,
    setError,
    reload,
    markManualJobId,
  } = activeJob;

  useEffect(() => {
    busyRef.current = busy !== null || detecting;
  }, [busy, detecting]);

  useEffect(() => {
    if (!ready) return;
    void countAppliedToday().then(setAppliedToday);
  }, [ready, application?.status, application?.appliedAt]);

  const missingCore = Boolean(
    profile &&
      (!profile.fullName.trim() ||
        !profile.email.trim() ||
        profile.experience.length === 0),
  );
  const capReached = Boolean(settings && appliedToday >= settings.dailyCap);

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
        fullText: coverLetterText(cv.coverLetter),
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
      const data = await sendBackground({
        type: 'LLM_GENERATE',
        profile,
        job,
        languageMode: settings.languageMode,
      });
      const docs = data.docs;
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
        `Tailored in ${docs.language.toUpperCase()} with ${data.model}. Review every bullet before applying.`,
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

      const target = await resolveApplyTarget(tabInfo, job.url);
      setTabInfo(target);

      if (platformFromUrl(target.url) === 'generic' && target.url !== job.url) {
        const label = atsLabelForUrl(target.url) ?? safeHostname(target.url);
        setExternal({ label, url: target.url });
        await recordStatus('external', version.id);
        setView('fill');
        setNotice(
          `Handed off to ${label}. Your documents are saved; finish the application on their site, then mark it as submitted.`,
        );
        return;
      }

      const readyToFill = await waitForTabReady(target.id);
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

    const { job: saved, result } = scoreJobRecord(profile, base, settings);
    await upsertJob(saved);
    markManualJobId(id);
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
      await navigator.clipboard.writeText(coverLetterText(cv.coverLetter));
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

  const tabs: { id: 'cv' | 'letter' | 'fill'; label: string; badge?: number }[] = [
    { id: 'cv', label: 'CV' },
    { id: 'letter', label: 'Letter' },
    { id: 'fill', label: 'Form', badge: fill ? 1 : undefined },
  ];

  const wordCount = cv
    ? countWords(coverLetterText(cv.coverLetter))
    : 0;
  const jobForView = job && profile && settings ? job : null;

  return (
    <div className="app-shell sidepanel-shell">
      <SidepanelHeader
        onOpenDashboard={() => void openDashboard()}
        onRefresh={reload}
      />

      {!ready && (
        <div className="row mt-3">
          <Spinner label="Loading your profile…" />
        </div>
      )}

      {ready && (!hasKey || missingCore) && (
        <SetupBanner
          missingCore={missingCore}
          hasKey={hasKey}
          onOpenDashboard={(hash) => void openDashboard(hash)}
        />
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
        <ManualCaptureCard
          draft={manual}
          onChange={setManual}
          onCapture={() => void captureManual()}
          onBack={() => setView('cv')}
        />
      )}

      {ready && !jobForView && view !== 'manual' && (
        <NoJobEmptyState
          tabInfo={tabInfo}
          onRetry={reload}
          onManual={() => setView('manual')}
          onOpenDashboard={() => void openDashboard()}
        />
      )}

      {jobForView && (
        <>
          <JobSummary job={jobForView} score={score} application={application} />

          <TailorActions
            hasCv={Boolean(cv)}
            application={application}
            busy={Boolean(busy)}
            detecting={detecting}
            hasKey={hasKey}
            capReached={capReached}
            onTailor={() => void tailor()}
            onApply={() => void startApply()}
            onDownloadCv={() => void downloadDocument('cv')}
          />

          {external && (
            <Alert
              tone="warn"
              title={`Handed off to ${external.label}`}
              action={
                <Button
                  size="sm"
                  startIcon={<OpenInNewIcon />}
                  onClick={() => {
                    if (external.url) void openTabUrl(external.url);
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

          {cv && profile && (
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
                <CvEditorCard
                  profile={profile}
                  cv={cv}
                  previewMode={previewMode}
                  dirty={dirty}
                  onTogglePreview={() => setPreviewMode((value) => !value)}
                  onOpenPdf={() => void previewDocument('cv')}
                  onPatch={patchCv}
                  onUpdateBullet={updateBullet}
                  onSave={() => void persistEdits()}
                />
              )}

              {view === 'letter' && (
                <LetterEditorCard
                  profile={profile}
                  cv={cv}
                  previewMode={previewMode}
                  dirty={dirty}
                  wordCount={wordCount}
                  onTogglePreview={() => setPreviewMode((value) => !value)}
                  onCopy={() => void copyLetter()}
                  onOpenPdf={() => void previewDocument('letter')}
                  onPatch={patchCv}
                  onSave={() => void persistEdits()}
                  onDownload={() => void downloadDocument('letter')}
                />
              )}

              {view === 'fill' && (
                <FillPanelCard
                  fill={fill}
                  external={external}
                  busy={Boolean(busy)}
                  tabInfo={tabInfo}
                  onManualFill={() => void manualFill()}
                  onMarkApplied={() => void markApplied()}
                  onOpenPdf={() => void previewDocument('cv')}
                  onOpenExternal={(url) => void openTabUrl(url)}
                />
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
