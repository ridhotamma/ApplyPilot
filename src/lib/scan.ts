import { platformFromUrl } from './constants';
import { canonicalUrl, hashId } from './util';import { scoreJob } from './scoring';
import { getJobs, getSearches, saveJobs, saveSearches } from './storage';
import type { Job, Profile, SearchSource, Settings } from './types';
import { closeTab, delay, openTab, sendToTab, waitForContentScript } from './tabs';

export type ScanPhase = 'opening' | 'extracting' | 'scoring' | 'done' | 'error';

export interface ScanUpdate {
  searchId: string;
  phase: ScanPhase;
  message: string;
  count?: number;
}

async function updateSearchMeta(
  searchId: string,
  patch: Partial<SearchSource>,
): Promise<void> {
  const searches = await getSearches();
  const next = searches.map((search) =>
    search.id === searchId ? { ...search, ...patch } : search,
  );
  await saveSearches(next);
}

export async function scanSearch(
  search: SearchSource,
  profile: Profile,
  settings: Settings,
  onUpdate: (update: ScanUpdate) => void,
): Promise<number> {
  let tabId: number | undefined;
  const report = (phase: ScanPhase, message: string, count?: number) =>
    onUpdate({ searchId: search.id, phase, message, count });

  report('opening', 'Opening search…');

  try {
    tabId = await openTab(search.url, false);
    await waitForContentScript(tabId, 30_000);

    report('extracting', 'Reading job cards…');
    const cards = await sendToTab(tabId, { type: 'SCAN_SEARCH' }, 30_000);

    report('scoring', `Scoring ${cards.length} job${cards.length === 1 ? '' : 's'}…`);
    const existing = await getJobs();
    const indexByUrl = new Map(
      existing.map((job, index) => [canonicalUrl(job.url), index]),
    );

    let created = 0;

    for (const card of cards) {
      const url = canonicalUrl(card.url);
      if (!url || !card.title) continue;
      const id = hashId('job', url);
      const index = indexByUrl.get(url);
      const existingJob = index !== undefined ? existing[index] : undefined;

      const base: Job = {
        id,
        platform: card.platform || platformFromUrl(url),
        url,
        title: card.title,
        company: card.company || existingJob?.company || '',
        location: card.location ?? existingJob?.location,
        salary: card.salary ?? existingJob?.salary,
        snippet: card.snippet ?? existingJob?.snippet,
        description: existingJob?.description,
        employmentType: existingJob?.employmentType,
        postedAt: existingJob?.postedAt,
        language: existingJob?.language,
        status: existingJob?.status ?? 'discovered',
        capturedAt: existingJob?.capturedAt ?? Date.now(),
        sourceSearchId: existingJob?.sourceSearchId ?? search.id,
      };

      const result = scoreJob(profile, base, settings);
      const scored: Job = {
        ...base,
        score: result.score,
        matchedSkills: result.matchedSkills,
        missingSkills: result.missingSkills,
        reasons: result.reasons,
      };

      if (index !== undefined) existing[index] = scored;
      else {
        existing.unshift(scored);
        created += 1;
      }
    }

    const trimmed = existing.slice(0, 500);
    await saveJobs(trimmed);
    await updateSearchMeta(search.id, {
      lastScanAt: Date.now(),
      lastScanCount: cards.length,
      lastError: undefined,
    });

    report('done', `Saved ${cards.length} job cards (${created} new).`, cards.length);
    return cards.length;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Scan failed.';
    await updateSearchMeta(search.id, {
      lastScanAt: Date.now(),
      lastError: message,
    });
    report('error', message);
    throw error;
  } finally {
    if (tabId) await closeTab(tabId);
    await delay(250);
  }
}

export async function scanSearches(
  searches: SearchSource[],
  profile: Profile,
  settings: Settings,
  onUpdate: (update: ScanUpdate) => void,
): Promise<{ scanned: number; errors: number }> {
  let scanned = 0;
  let errors = 0;
  for (const search of searches) {
    try {
      await scanSearch(search, profile, settings, onUpdate);
      scanned += 1;
    } catch {
      errors += 1;
    }
  }
  return { scanned, errors };
}
