import { browser } from 'wxt/browser';
import { errorMessage } from '~/lib/messages';
import type {
  ProfileLinkPage,
  ProfileLinksFetchResult,
} from '~/lib/types';

const MAX_PAGE_TEXT = 20_000;
const TAB_LOAD_TIMEOUT_MS = 25_000;

export function parseProfileUrls(input: string): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();

  for (const raw of input.split(/[\s,]+/)) {
    let candidate = raw.trim();
    if (!candidate) continue;
    if (!/^https?:\/\//i.test(candidate)) {
      if (!/^[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(candidate)) continue;
      candidate = `https://${candidate}`;
    }
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      parsed.hash = '';
      const value = parsed.toString();
      if (seen.has(value)) continue;
      seen.add(value);
      urls.push(value);
    } catch {
      // Ignore tokens that are not valid URLs.
    }
  }

  return urls;
}

export function profileLinkOrigins(urls: string[]): string[] {
  const origins = new Set<string>();
  for (const url of urls) {
    try {
      const parsed = new URL(url);
      origins.add(`${parsed.protocol}//${parsed.hostname}/*`);
    } catch {
      // Skip invalid URLs.
    }
  }
  return [...origins];
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitForTabComplete(tabId: number, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      browser.tabs.onUpdated.removeListener(listener);
      resolve();
    };
    const listener = (updatedId: number, info: { status?: string }) => {
      if (updatedId === tabId && info.status === 'complete') finish();
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      browser.tabs.onUpdated.removeListener(listener);
      reject(new Error('The page took too long to load.'));
    }, timeoutMs);

    browser.tabs.onUpdated.addListener(listener);
    void browser.tabs
      .get(tabId)
      .then((tab) => {
        if (tab.status === 'complete') finish();
      })
      .catch(() => {
        // Wait for the update event or timeout.
      });
  });
}

function extractProfilePage(): {
  finalUrl: string;
  title: string;
  text: string;
} {
  const meta = (key: string) => {
    const element = document.querySelector(
      `meta[property="${key}"], meta[name="${key}"]`,
    );
    return element?.getAttribute('content')?.trim() ?? '';
  };
  const title = document.title || meta('og:title');
  const description = meta('og:description') || meta('description');
  const headings = [...document.querySelectorAll('h1, h2')]
    .slice(0, 24)
    .map((element) => element.textContent?.replace(/\s+/g, ' ').trim() ?? '')
    .filter(Boolean)
    .join('\n');
  const body = (document.body?.innerText ?? '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    finalUrl: location.href,
    title,
    text: [title, description, headings, body]
      .filter(Boolean)
      .join('\n\n')
      .trim()
      .slice(0, 20_000),
  };
}

function extractProfilePageFromDocument(
  doc: Document,
  finalUrl: string,
): { finalUrl: string; title: string; text: string } {
  const meta = (key: string) => {
    const element = doc.querySelector(
      `meta[property="${key}"], meta[name="${key}"]`,
    );
    return element?.getAttribute('content')?.trim() ?? '';
  };
  const title = doc.title || meta('og:title');
  const description = meta('og:description') || meta('description');
  const headings = [...doc.querySelectorAll('h1, h2')]
    .slice(0, 24)
    .map((element) => element.textContent?.replace(/\s+/g, ' ').trim() ?? '')
    .filter(Boolean)
    .join('\n');
  doc
    .querySelectorAll('script, style, noscript, template, svg')
    .forEach((element) => element.remove());
  const body = (doc.body?.textContent ?? '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    finalUrl,
    title,
    text: [title, description, headings, body]
      .filter(Boolean)
      .join('\n\n')
      .trim()
      .slice(0, 20_000),
  };
}

function finalizeExtractedPage(
  url: string,
  extracted: { finalUrl: string; title: string; text: string },
): ProfileLinkPage {
  if (
    /\/authwall|\/login|\/signin|\/sign-in|\/oauth|\/uas\/login/i.test(
      extracted.finalUrl,
    )
  ) {
    throw new Error(
      'Redirected to a sign-in page. Sign in to this site in Chrome, then try again.',
    );
  }
  if (extracted.text.length < 100) {
    throw new Error(
      'The page had too little readable text. It may require login or block automated access.',
    );
  }
  return {
    url,
    finalUrl: extracted.finalUrl,
    title: extracted.title || extracted.finalUrl,
    text: extracted.text.slice(0, MAX_PAGE_TEXT),
  };
}

async function fetchOneProfilePageViaFetch(
  url: string,
): Promise<ProfileLinkPage> {
  let response: Response;
  try {
    response = await fetch(url, {
      credentials: 'include',
      redirect: 'follow',
    });
  } catch (error) {
    throw new Error(
      `Could not load the page: ${errorMessage(error)}`,
    );
  }
  if (!response.ok) {
    throw new Error(`The page returned HTTP ${response.status}.`);
  }
  const html = await response.text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const finalUrl = response.url || url;
  return finalizeExtractedPage(
    url,
    extractProfilePageFromDocument(doc, finalUrl),
  );
}

async function fetchOneProfilePageViaTab(
  url: string,
): Promise<ProfileLinkPage> {
  const tab = await browser.tabs.create({ url, active: false });
  if (!tab.id) throw new Error('Chrome refused to open a background tab.');
  const tabId = tab.id;

  try {
    await waitForTabComplete(tabId, TAB_LOAD_TIMEOUT_MS);

    let extracted:
      | { finalUrl: string; title: string; text: string }
      | undefined;
    for (let attempt = 0; attempt < 3; attempt++) {
      await delay(attempt === 0 ? 1600 : 1200);
      const results = await browser.scripting.executeScript({
        target: { tabId },
        func: extractProfilePage,
      });
      extracted = results[0]?.result as
        | { finalUrl: string; title: string; text: string }
        | undefined;
      if (extracted && extracted.text.length >= 160) break;
    }

    if (!extracted) throw new Error('Could not read the page contents.');
    return finalizeExtractedPage(url, extracted);
  } finally {
    try {
      await browser.tabs.remove(tabId);
    } catch {
      // The tab may already be closed.
    }
  }
}

function isScriptingUnavailableError(error: unknown): boolean {
  const message = errorMessage(error).toLowerCase();
  return (
    message.includes('executescript') ||
    message.includes('scripting') ||
    message.includes('cannot read properties of undefined')
  );
}

async function fetchOneProfilePage(url: string): Promise<ProfileLinkPage> {
  const canUseTabs =
    typeof browser.tabs?.create === 'function' &&
    typeof browser.scripting?.executeScript === 'function';
  if (!canUseTabs) return fetchOneProfilePageViaFetch(url);

  try {
    return await fetchOneProfilePageViaTab(url);
  } catch (error) {
    if (isScriptingUnavailableError(error)) {
      return fetchOneProfilePageViaFetch(url);
    }
    throw error;
  }
}

export async function fetchProfilePages(
  urls: string[],
): Promise<ProfileLinksFetchResult> {
  const pages: ProfileLinkPage[] = [];
  const errors: ProfileLinksFetchResult['errors'] = [];

  for (const url of parseProfileUrls(urls.join('\n'))) {
    try {
      pages.push(await fetchOneProfilePage(url));
    } catch (error) {
      errors.push({ url, error: errorMessage(error) });
    }
  }

  return { pages, errors };
}
