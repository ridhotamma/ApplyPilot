import { useCallback, useEffect, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import { isSupportedPlatform } from '~/lib/constants';
import { detectLanguage } from '~/lib/language';
import { errorMessage } from '~/lib/messages';
import { getDocumentsForJob } from '~/lib/storage';
import { getActiveTab, sendToTab, type ActiveTab } from '~/lib/tabs';
import type {
  CoverLetterDocument,
  CvDocument,
  Job,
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

  const clearJob = useCallback(() => {
    jobIdRef.current = null;
    setJob(null);
    setCv(null);
    setCoverLetter(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!ready) return;
    if (busyRef.current) return;

    setError(null);
    const tab = await getActiveTab();
    setTabInfo(tab);

    if (!tab || !isSupportedPlatform(tab.url)) {
      clearJob();
      return;
    }

    setDetecting(true);
    try {
      const context = await sendToTab(tab.id, { type: 'GET_JOB' }, 25_000);
      const id = hashId('job', context.url);
      const nextJob: Job = {
        ...context,
        id,
        language: context.language ?? detectLanguage(context.description),
      };

      if (jobIdRef.current !== id) {
        jobIdRef.current = id;
        onJobSwitch();
      }

      setJob(nextJob);
      const saved = await getDocumentsForJob(id);
      setCv(saved?.cv ?? null);
      setCoverLetter(saved?.coverLetter ?? null);
    } catch (caught) {
      clearJob();
      setError(errorMessage(caught));
    } finally {
      setDetecting(false);
    }
  }, [ready, busyRef, onJobSwitch, clearJob]);

  useEffect(() => {
    if (ready) void refresh();
  }, [ready, refresh, reloadToken]);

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
