import { browser } from 'wxt/browser';
import type {
  ContentRequest,
  ContentResponseData,
  RuntimeResponse,
} from '~/lib/messages';

export interface ActiveTab {
  id: number;
  url: string;
  title: string;
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function toActiveTab(tab: {
  id?: number;
  url?: string;
  title?: string;
}): ActiveTab | null {
  if (!tab.id || !tab.url) return null;
  return { id: tab.id, url: tab.url, title: tab.title ?? '' };
}

export async function getActiveTab(): Promise<ActiveTab | null> {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  return tab ? toActiveTab(tab) : null;
}

export async function getTab(tabId: number): Promise<ActiveTab | null> {
  try {
    const tab = await browser.tabs.get(tabId);
    return toActiveTab(tab);
  } catch {
    return null;
  }
}

export async function sendToTab<T extends ContentRequest['type']>(
  tabId: number,
  message: Extract<ContentRequest, { type: T }>,
  timeoutMs = 15_000,
): Promise<ContentResponseData[T]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('The page did not respond. Reload the tab once, then retry.'));
    }, timeoutMs);

    browser.tabs
      .sendMessage(tabId, message)
      .then((response: unknown) => {
        clearTimeout(timer);
        const typed = response as RuntimeResponse<ContentResponseData[T]> | undefined;
        if (!typed) {
          reject(new Error('The page returned an empty response. Reload the tab once.'));
          return;
        }
        if (typed.ok) resolve(typed.data);
        else reject(new Error(typed.error));
      })
      .catch((error: unknown) => {
        clearTimeout(timer);
        const messageText =
          error instanceof Error ? error.message : 'Could not reach the page.';
        if (/receiving end does not exist|could not establish connection/i.test(messageText)) {
          reject(
            new Error(
              'ApplyPilot is not attached to this tab yet. Reload the page once, then retry.',
            ),
          );
        } else {
          reject(error instanceof Error ? error : new Error(messageText));
        }
      });
  });
}

export async function pingTab(tabId: number): Promise<boolean> {
  try {
    await sendToTab(tabId, { type: 'PING' }, 2_500);
    return true;
  } catch {
    return false;
  }
}

export async function waitForContentScript(
  tabId: number,
  timeoutMs = 25_000,
): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await pingTab(tabId)) return;
    await delay(600);
  }
  throw new Error('The page never finished loading, or the adapter is not available.');
}

export async function openTab(url: string, active = true): Promise<number> {
  const tab = await browser.tabs.create({ url, active });
  if (!tab.id) throw new Error('Chrome refused to open the tab.');
  return tab.id;
}

export async function closeTab(tabId: number): Promise<void> {
  try {
    await browser.tabs.remove(tabId);
  } catch {
    // The tab may already be closed.
  }
}

export async function openDashboard(hash = ''): Promise<void> {
  const suffix = hash ? `#${hash.replace(/^#/, '')}` : '';
  await browser.tabs.create({
    url: browser.runtime.getURL(`/dashboard.html${suffix}`),
    active: true,
  });
}

export async function openTabUrl(url: string): Promise<void> {
  await browser.tabs.create({ url, active: true });
}
