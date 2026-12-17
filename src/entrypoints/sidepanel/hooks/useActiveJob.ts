import { useCallback, useEffect, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import { isSupportedPlatform } from '~/lib/constants';
import { detectLanguage } from '~/lib/language';
import { errorMessage } from '~/lib/messages';
import { getDocumentsForJob, recordJobCaptured } from '~/lib/storage';
import { getActiveTab, sendToTab, type ActiveTab } from '~/lib/tabs';
import type {
  CoverLetterDocument,
  CvDocument,
  Job,
  JobContext,
} from '~/lib/types';
import { hashId } from '~/lib/util';

interface UseActiveJobOptions {
  ready: boolean;
  busyRef: { current: boolean };
  onJobSwitch: () => void;
}

export function useActiveJob({
  ready,
  busyRef,
  onJobSwitch,
}: UseActiveJobOptions) {
  const [tabInfo, setTabInfo] = useState<ActiveTab | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [cv, setCv] = useState<CvDocument | null>(null);
  const [coverLetter, setCoverLetter] = useState<CoverLetterDocument | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const jobIdRef = useRef<string | null>(null);
  const inFlightRef = useRef(false);

  const clearJob = useCallback(() => {
    jobIdRef.current = null;
    setJob(null);
    setCv(null);
    setCoverLetter(null);
  }, []);

  const applyContext = useCallback(
    async (context: JobContext) => {
      const id = hashId('job', context.url);
      const nextJob: Job = {
        ...context,
        id,
        language: context.language ?? detectLanguage(context.description),
      };

      if (jobIdRef.current !== id) {
        jobIdRef.current = id;
        onJobSwitch();
        void recordJobCaptured(nextJob).catch(() => undefined);
      }

      setJob(nextJob);
      const saved = await getDocumentsForJob(id);
      if (jobIdRef.current === id) {
        setCv(saved?.cv ?? null);
        setCoverLetter(saved?.coverLetter ?? null);
      }
    },
    [onJobSwitch],
  );

  const refresh = useCallback(async () => {
    if (!ready) return;
    if (busyRef.current) return;
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    setError(null);
    try {
      const tab = await getActiveTab();
      setTabInfo(tab);

      if (!tab || !isSupportedPlatform(tab.url)) {
        clearJob();
        return;
      }

      setDetecting(true);
      try {
        const context = await sendToTab(tab.id, { type: 'GET_JOB' }, 25_000);
        await applyContext(context);
      } catch (caught) {
        clearJob();
        setError(errorMessage(caught));
      } finally {
        setDetecting(false);
      }
    } finally {
      inFlightRef.current = false;
    }
  }, [ready, busyRef, clearJob, applyContext]);

  useEffect(() => {
    if (ready) void refresh();
  }, [ready, refresh, reloadToken]);

  useEffect(() => {
    if (!ready) return;

    let cancelled = false;
    let polling = false;

    const poll = async () => {
      if (cancelled || polling || document.hidden) return;
      if (busyRef.current || inFlightRef.current) return;
      polling = true;
      try {
        const tab = await getActiveTab();
        if (cancelled || !tab || !isSupportedPlatform(tab.url)) return;
        if (busyRef.current || inFlightRef.current) return;
        const context = await sendToTab(tab.id, { type: 'GET_JOB' }, 8_000);
        if (cancelled) return;
        const id = hashId('job', context.url);
        if (jobIdRef.current === id) return;
        if (busyRef.current) return;
        await applyContext(context);
        if (!cancelled) setError(null);
      } catch {
        // Explicit refresh owns user-facing errors; polling only picks up readable jobs.
      } finally {
        polling = false;
      }
    };

    const timer = window.setInterval(() => {
      void poll();
    }, 1200);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [ready, busyRef, applyContext]);

  useEffect(() => {
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setReloadToken((value) => value + 1), 450);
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

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);
  const markManualJobId = useCallback((id: string) => {
    jobIdRef.current = id;
  }, []);

  return {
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
  };
}
