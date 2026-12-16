import { useCallback, useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { platformFromUrl } from '~/lib/constants';
import { coverLetterText } from '~/lib/cover-letter';
import { detectLanguage } from '~/lib/language';
import { errorMessage } from '~/lib/messages';
import { buildCoverLetterPdf, buildCvPdf, downloadPdf, openPdf } from '~/lib/pdf';
import { sendBackground } from '~/lib/runtime';
import { saveCoverLetterForJob, saveCvForJob } from '~/lib/storage';
import { openDashboard } from '~/lib/tabs';
import type {
  CoverLetterDocument,
  CvDocument,
  Job,
} from '~/lib/types';
import { countWords, hashId } from '~/lib/util';
import { CvEditorCard } from '~/entrypoints/sidepanel/components/CvEditorCard';
import { GenerateActions } from '~/entrypoints/sidepanel/components/GenerateActions';
import { JobSummary } from '~/entrypoints/sidepanel/components/JobSummary';
import { LetterEditorCard } from '~/entrypoints/sidepanel/components/LetterEditorCard';
import { ManualCaptureCard } from '~/entrypoints/sidepanel/components/ManualCaptureCard';
import { NoJobEmptyState } from '~/entrypoints/sidepanel/components/NoJobEmptyState';
import { SetupBanner } from '~/entrypoints/sidepanel/components/SetupBanner';
import { SidepanelHeader } from '~/entrypoints/sidepanel/components/SidepanelHeader';
import { useActiveJob } from '~/entrypoints/sidepanel/hooks/useActiveJob';
import { useProfileData } from '~/entrypoints/sidepanel/hooks/useProfileData';

type BusyAction = 'cv' | 'coverLetter' | null;

export function App() {
  const { ready, profile, settings, hasKey } = useProfileData();

  const [busy, setBusy] = useState<BusyAction>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dirtyCv, setDirtyCv] = useState(false);
  const [dirtyLetter, setDirtyLetter] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState<
    'cv' | 'coverLetter' | null
  >(null);
  const [cvPreview, setCvPreview] = useState(false);
  const [letterPreview, setLetterPreview] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manual, setManual] = useState({
    title: '',
    company: '',
    description: '',
  });

  const busyRef = useRef(false);

  const onJobSwitch = useCallback(() => {
    setDirtyCv(false);
    setDirtyLetter(false);
    setConfirmRegenerate(null);
    setCvPreview(false);
    setLetterPreview(false);
    setNotice(null);
    setManualOpen(false);
  }, []);

  const missingCore = Boolean(
    profile &&
      (!profile.fullName.trim() ||
        !profile.email.trim() ||
        profile.experience.length === 0),
  );
  const setupIncomplete = ready && (!hasKey || missingCore);
  const jobReady = ready && hasKey && !missingCore;

  const activeJob = useActiveJob({ ready: jobReady, busyRef, onJobSwitch });
  const {
    tabInfo,
    job,
    setJob,
    cv,
    setCv,
    coverLetter,
    setCoverLetter,
    detecting,
    error,
    setError,
    reload,
    markManualJobId,
  } = activeJob;

  useEffect(() => {
    busyRef.current = busy !== null || detecting;
  }, [busy, detecting]);

  const persistCvEdits = async (): Promise<CvDocument | null> => {
    if (!cv || !job) return null;
    if (!dirtyCv) return cv;
    const next: CvDocument = {
      ...cv,
      updatedAt: Date.now(),
      edited: true,
      skills: cv.skills.map((skill) => skill.trim()).filter(Boolean),
      experience: cv.experience.map((item) => ({
        ...item,
        bullets: item.bullets.map((bullet) => bullet.trim()).filter(Boolean),
      })),
    };
    await saveCvForJob(job, next);
    setCv(next);
    setDirtyCv(false);
    return next;
  };

  const persistLetterEdits = async (): Promise<CoverLetterDocument | null> => {
    if (!coverLetter || !job) return null;
    if (!dirtyLetter) return coverLetter;
    const content = {
      greeting: coverLetter.greeting.trim(),
      paragraphs: coverLetter.paragraphs
        .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
        .filter(Boolean),
      closing: coverLetter.closing.trim(),
    };
    const next: CoverLetterDocument = {
      ...coverLetter,
      ...content,
      fullText: coverLetterText(content),
      updatedAt: Date.now(),
      edited: true,
    };
    await saveCoverLetterForJob(job, next);
    setCoverLetter(next);
    setDirtyLetter(false);
    return next;
  };

  const patchCv = (patch: Partial<CvDocument>) => {
    if (!cv) return;
    setCv({ ...cv, ...patch });
    setDirtyCv(true);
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
    setDirtyCv(true);
  };

  const patchLetter = (patch: Partial<CoverLetterDocument>) => {
    if (!coverLetter) return;
    setCoverLetter({ ...coverLetter, ...patch });
    setDirtyLetter(true);
  };

  const generateCv = async () => {
    if (!profile || !settings || !job) return;
    if (!hasKey) {
      setError('Add a model key in Settings before generating documents.');
      return;
    }
    if (missingCore) {
      setError(
        'Your master profile needs a full name, email, and at least one work experience before generating documents.',
      );
      return;
    }

    setBusy('cv');
    setError(null);
    setNotice(null);

    try {
      const data = await sendBackground({
        type: 'LLM_GENERATE_CV',
        profile,
        job,
        languageMode: settings.languageMode,
      });
      const next: CvDocument = {
        ...data.cv,
        edited: false,
        updatedAt: Date.now(),
      };
      await saveCvForJob(job, next);
      setCv(next);
      setDirtyCv(false);
      setCvPreview(false);
      setNotice(
        `CV/resume generated in ${data.cv.language.toUpperCase()} with ${data.model}. Download the PDF and upload it manually.`,
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const generateCoverLetter = async () => {
    if (!profile || !settings || !job) return;
    if (!hasKey) {
      setError('Add a model key in Settings before generating documents.');
      return;
    }
    if (missingCore) {
      setError(
        'Your master profile needs a full name, email, and at least one work experience before generating documents.',
      );
      return;
    }

    setBusy('coverLetter');
    setError(null);
    setNotice(null);

    try {
      const data = await sendBackground({
        type: 'LLM_GENERATE_COVER_LETTER',
        profile,
        job,
        languageMode: settings.languageMode,
        cv: cv
          ? {
              headline: cv.headline,
              summary: cv.summary,
              language: cv.language,
            }
          : undefined,
      });
      const content = {
        greeting: data.coverLetter.greeting,
        paragraphs: data.coverLetter.paragraphs,
        closing: data.coverLetter.closing,
      };
      const next: CoverLetterDocument = {
        ...data.coverLetter,
        ...content,
        fullText: coverLetterText(content),
        edited: false,
        updatedAt: Date.now(),
      };
      await saveCoverLetterForJob(job, next);
      setCoverLetter(next);
      setDirtyLetter(false);
      setLetterPreview(false);
      setNotice(
        `Cover letter generated in ${data.coverLetter.language.toUpperCase()} with ${data.model}. Copy or download it, then paste it on the application page.`,
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const downloadCv = async () => {
    if (!profile || !job || !cv) return;
    try {
      const version = (await persistCvEdits()) ?? cv;
      const pdf = buildCvPdf(profile, version, job);
      downloadPdf(pdf);
      setNotice(`Downloaded ${pdf.fileName}`);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  const previewCv = async () => {
    if (!profile || !job || !cv) return;
    try {
      const version = (await persistCvEdits()) ?? cv;
      openPdf(buildCvPdf(profile, version, job));
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  const downloadCoverLetter = async () => {
    if (!profile || !job || !coverLetter) return;
    try {
      const letter = (await persistLetterEdits()) ?? coverLetter;
      const pdf = buildCoverLetterPdf(profile, letter, job, cv?.headline);
      downloadPdf(pdf);
      setNotice(`Downloaded ${pdf.fileName}`);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  const previewCoverLetter = async () => {
    if (!profile || !job || !coverLetter) return;
    try {
      const letter = (await persistLetterEdits()) ?? coverLetter;
      openPdf(buildCoverLetterPdf(profile, letter, job, cv?.headline));
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  const copyCoverLetter = async () => {
    if (!coverLetter) return;
    try {
      const letter = (await persistLetterEdits()) ?? coverLetter;
      await navigator.clipboard.writeText(coverLetterText(letter));
      setNotice('Cover letter copied to clipboard.');
    } catch {
      setError('Clipboard access was blocked. Select the text and copy it manually.');
    }
  };

  const captureManual = async () => {
    if (!profile) return;
    const description = manual.description.trim();
    if (manual.title.trim().length < 2 || description.length < 80) {
      setError('Add a job title and at least a few sentences of description.');
      return;
    }

    const url = tabInfo?.url ?? `manual://${Date.now()}`;
    const title = manual.title.trim();
    const company = manual.company.trim();
    const id = hashId('job', `${url}::${title}`);
    const nextJob: Job = {
      id,
      platform: platformFromUrl(url),
      url,
      title,
      company,
      description,
      language: detectLanguage(description),
    };
    markManualJobId(id);
    setJob(nextJob);
    setCv(null);
    setCoverLetter(null);
    setDirtyCv(false);
    setDirtyLetter(false);
    setCvPreview(false);
    setLetterPreview(false);
    setManualOpen(false);
    setNotice('Job captured manually. You can generate your documents now.');
  };

  const busyLabel =
    busy === 'cv'
      ? 'Generating your CV/resume…'
      : busy === 'coverLetter'
        ? 'Generating your cover letter…'
        : null;
  const busyBody =
    busy === 'cv'
      ? 'Tailoring your experience, skills, and summary to this job description.'
      : busy === 'coverLetter'
        ? 'Writing a cover letter from your profile facts and the job description.'
        : undefined;

  const wordCount = coverLetter
    ? countWords(coverLetterText(coverLetter))
    : 0;

  return (
    <Box sx={{ minWidth: 320, bgcolor: 'background.default' }}>
      <SidepanelHeader
        onOpenDashboard={() => void openDashboard()}
        onRefresh={reload}
      />

      <Stack spacing={2.5} sx={{ px: 2.5, pt: 2.5, pb: 7 }}>
        {!ready && (
          <Stack
            role="status"
            aria-live="polite"
            spacing={1.5}
            sx={{ alignItems: 'center', py: 7, textAlign: 'center' }}
          >
            <CircularProgress size={32} thickness={4} />
            <Typography sx={{ fontSize: 17, fontWeight: 600 }}>
              Loading your profile…
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ maxWidth: 420, lineHeight: 1.6 }}
            >
              Getting your local profile, settings, and saved documents ready.
            </Typography>
          </Stack>
        )}

        {setupIncomplete && (
          <SetupBanner
            missingCore={missingCore}
            hasKey={hasKey}
            onOpenDashboard={(hash) => void openDashboard(hash)}
          />
        )}

        {ready && !setupIncomplete && (
          <>
            {error && (
              <Alert
                severity="error"
                action={
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={() => setError(null)}
                  >
                    Dismiss
                  </Button>
                }
              >
                <AlertTitle>Something went wrong</AlertTitle>
                {error}
              </Alert>
            )}

            {notice && (
              <Alert
                severity="info"
                action={
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={() => setNotice(null)}
                  >
                    Dismiss
                  </Button>
                }
              >
                {notice}
              </Alert>
            )}

            {busyLabel && (
              <Stack
                role="status"
                aria-live="polite"
                spacing={1.25}
                sx={{
                  alignItems: 'center',
                  py: 4,
                  textAlign: 'center',
                }}
              >
                <CircularProgress size={24} thickness={4} />
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>
                  {busyLabel}
                </Typography>
                {busyBody && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ lineHeight: 1.55 }}
                  >
                    {busyBody}
                  </Typography>
                )}
              </Stack>
            )}

            {detecting && !job && (
              <Stack
                role="status"
                aria-live="polite"
                spacing={1.5}
                sx={{ alignItems: 'center', py: 7, textAlign: 'center' }}
              >
                <CircularProgress size={32} thickness={4} />
                <Typography sx={{ fontSize: 17, fontWeight: 600 }}>
                  Reading this job page…
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ maxWidth: 420, lineHeight: 1.6 }}
                >
                  Extracting the job title, company, location, and full
                  description from this tab.
                </Typography>
              </Stack>
            )}

            {!job && manualOpen && (
              <ManualCaptureCard
                draft={manual}
                onChange={setManual}
                onCapture={() => void captureManual()}
                onBack={() => setManualOpen(false)}
              />
            )}

            {!job && !manualOpen && !detecting && (
              <NoJobEmptyState
                tabInfo={tabInfo}
                onRetry={reload}
                onManual={() => setManualOpen(true)}
                onOpenDashboard={() => void openDashboard()}
              />
            )}

            {job && profile && settings && (
              <>
                <JobSummary job={job} />

                <GenerateActions
                  hasKey={hasKey}
                  missingCore={missingCore}
                  hasCv={Boolean(cv)}
                  hasCoverLetter={Boolean(coverLetter)}
                  busy={busy}
                  detecting={detecting}
                  onGenerateCv={() => {
                    if (cv) setConfirmRegenerate('cv');
                    else void generateCv();
                  }}
                  onGenerateCoverLetter={() => {
                    if (coverLetter) setConfirmRegenerate('coverLetter');
                    else void generateCoverLetter();
                  }}
                />

                {cv && (
                  <CvEditorCard
                    profile={profile}
                    cv={cv}
                    previewMode={cvPreview}
                    dirty={dirtyCv}
                    onTogglePreview={() => setCvPreview((value) => !value)}
                    onOpenPdf={() => void previewCv()}
                    onDownload={() => void downloadCv()}
                    onPatch={patchCv}
                    onUpdateBullet={updateBullet}
                    onSave={() => void persistCvEdits()}
                  />
                )}

                {coverLetter && (
                  <LetterEditorCard
                    profile={profile}
                    letter={coverLetter}
                    headline={cv?.headline}
                    previewMode={letterPreview}
                    dirty={dirtyLetter}
                    wordCount={wordCount}
                    onTogglePreview={() => setLetterPreview((value) => !value)}
                    onCopy={() => void copyCoverLetter()}
                    onOpenPdf={() => void previewCoverLetter()}
                    onPatch={patchLetter}
                    onSave={() => void persistLetterEdits()}
                    onDownload={() => void downloadCoverLetter()}
                  />
                )}
              </>
            )}
          </>
        )}
      </Stack>

      <Dialog
        open={Boolean(confirmRegenerate)}
        onClose={() => setConfirmRegenerate(null)}
        maxWidth="xs"
        fullWidth
        aria-labelledby="regenerate-dialog-title"
      >
        <DialogTitle id="regenerate-dialog-title">
          {confirmRegenerate === 'cv'
            ? 'Regenerate CV/Resume?'
            : 'Regenerate cover letter?'}
        </DialogTitle>
        <DialogContent>
          <DialogContentText
            sx={{ fontSize: 14, lineHeight: 1.6, color: 'text.secondary' }}
          >
            {confirmRegenerate === 'cv'
              ? 'This replaces your current CV/resume draft for this job. This cannot be undone.'
              : 'This replaces your current cover letter draft for this job. This cannot be undone.'}
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={() => setConfirmRegenerate(null)}
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            color="primary"
            onClick={() => {
              const target = confirmRegenerate;
              setConfirmRegenerate(null);
              if (target === 'cv') void generateCv();
              else if (target === 'coverLetter') void generateCoverLetter();
            }}
          >
            Regenerate
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
