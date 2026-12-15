import { useCallback, useEffect, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import { isSupportedPlatform } from '~/lib/constants';
import { findDuplicate } from '~/lib/dedupe';
import { detectLanguage } from '~/lib/language';
import { errorMessage } from '~/lib/messages';
import { scoreJobRecord } from '~/lib/scoring';
import {
  getApplications,
  getCvForJob,
  getJobs,
  upsertJob,
} from '~/lib/storage';
import { getActiveTab, sendToTab, type ActiveTab } from '~/lib/tabs';
import type {
  Application,
  CvVersion,
  Job,
  Profile,
  ScoreResult,
  Settings,
} from '~/lib/types';
import { hashId } from '~/lib/util';

interface UseActiveJobOptions {
  ready: boolean;
  profile: Profile | null;
  settings: Settings | null;
  busyRef: { current: boolean };
  onJobSwitch: () => void;
}

export function useActiveJob({
  ready,
  profile,
  settings,
  busyRef,
  onJobSwitch,
}: UseActiveJobOptions) {
  const [tabInfo, setTabInfo] = useState<ActiveTab | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [score, setScore] = useState<ScoreResult | null>(null);
  const [cv, setCv] = useState<CvVersion | null>(null);
  const [application, setApplication] = useState<Application | null>(null);
  const [duplicate, setDuplicate] = useState<Application | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const jobIdRef = useRef<string | null>(null);

  const clearJob = useCallback(() => {
    jobIdRef.current = null;
    setJob(null);
    setScore(null);
    setCv(null);
    setApplication(null);
    setDuplicate(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!ready || !profile || !settings) return;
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

      const { job: saved, result } = scoreJobRecord(profile, base, settings);
      await upsertJob(saved);

      if (jobIdRef.current !== saved.id) {
        jobIdRef.current = saved.id;
        onJobSwitch();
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
      clearJob();
      setError(errorMessage(caught));
    } finally {
      setDetecting(false);
    }
  }, [ready, profile, settings, busyRef, onJobSwitch, clearJob]);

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
  };
}
