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

export async function sendToTab<T extends ContentRequest['type']>(
  tabId: number,
  message: Extract<ContentRequest, { type: T }>,
  timeoutMs = 15_000,
): Promise<ContentResponseData[T]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Page did not respond. Reload and retry.'));
    }, timeoutMs);

    browser.tabs
      .sendMessage(tabId, message)
      .then((response: unknown) => {
        clearTimeout(timer);
        const typed = response as RuntimeResponse<ContentResponseData[T]> | undefined;
        if (!typed) {
          reject(new Error('Empty page response. Reload.'));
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
          reject(new Error('Reload this tab to reconnect.'));
        } else {
          reject(error instanceof Error ? error : new Error(messageText));
        }
      });
  });
}

export async function openDashboard(hash = ''): Promise<void> {
  const suffix = hash ? `#${hash.replace(/^#/, '')}` : '';
  await browser.tabs.create({
    url: browser.runtime.getURL(`/dashboard.html${suffix}`),
    active: true,
  });
}
