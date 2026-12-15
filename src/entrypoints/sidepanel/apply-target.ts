import { browser } from 'wxt/browser';
import { atsLabelForUrl } from '~/lib/constants';
import {
  delay,
  getActiveTab,
  getTab,
  pingTab,
  type ActiveTab,
} from '~/lib/tabs';

export async function resolveApplyTarget(
  source: ActiveTab,
  jobUrl: string,
): Promise<ActiveTab> {
  await delay(2200);

  let target: ActiveTab = source;
  target = (await getTab(source.id)) ?? target;
  const active = await getActiveTab();

  try {
    const allTabs = await browser.tabs.query({});
    const spawned = allTabs.find(
      (item) =>
        item.openerTabId === source.id &&
        item.id &&
        item.id !== target.id &&
        item.url &&
        item.url !== source.url,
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
      openedByJob = activeTab.openerTabId === source.id;
    } catch {
      openedByJob = false;
    }

    const looksLikeApply =
      Boolean(atsLabelForUrl(active.url)) ||
      /apply|lamar|application|review|career/i.test(active.url);

    let differentHost = false;
    try {
      differentHost =
        new URL(active.url).hostname !== new URL(jobUrl).hostname;
    } catch {
      differentHost = false;
    }

    if (openedByJob || looksLikeApply || differentHost) target = active;
  }

  return target;
}

export async function waitForTabReady(
  tabId: number,
  attempts = 12,
): Promise<boolean> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (await pingTab(tabId)) return true;
    await delay(1000);
  }
  return false;
}
