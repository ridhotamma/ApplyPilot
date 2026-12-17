import { createAdapter } from '~/adapters/base';
import { cleanText, isVisible } from '~/adapters/dom';

const SPLIT_VIEW_TITLE_SELECTOR =
  '[data-testid="vj-job-title"], [data-testid="vj-job-title-compact"]';

const EMPLOYMENT_TYPE_PATTERN =
  /\b(full[- ]?time|part[- ]?time|contract|contractor|temporary|temp|internship|intern|seasonal|permanent|freelance|casual|volunteer|penuh waktu|paruh waktu|kontrak|magang|tetap)\b/i;

interface IndeedSummaryRow {
  text: string;
  hasAriaLabel: boolean;
}

interface IndeedSummaryFields {
  salary: string;
  employmentType: string;
  location: string;
}

function visibleElements(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll(selector)].filter(
    (element): element is HTMLElement =>
      element instanceof HTMLElement &&
      isVisible(element) &&
      cleanText(element.textContent).length > 0,
  );
}

function splitViewTitle(doc: Document): HTMLElement | null {
  return visibleElements(doc, SPLIT_VIEW_TITLE_SELECTOR)[0] ?? null;
}

function indeedDetailsRoot(doc: Document): ParentNode {
  const title = splitViewTitle(doc);
  if (!title) return doc;

  const region = title.closest('[role="region"], #jobsearch-ViewjobPaneWrapper');
  if (region instanceof HTMLElement && isVisible(region)) return region;

  let ancestor = title.parentElement;
  while (ancestor && ancestor !== doc.body) {
    if (
      ancestor.querySelector(
        '[data-testid="viewjob-job-content"], [data-testid="structured-job-summary"], [data-testid="company-info-metadata"]',
      )
    ) {
      return ancestor;
    }
    ancestor = ancestor.parentElement;
  }
  return doc;
}

function summaryRows(root: ParentNode): IndeedSummaryRow[] {
  const summary = root.querySelector('[data-testid="structured-job-summary"]');
  if (!(summary instanceof HTMLElement) || !isVisible(summary)) return [];

  return [...summary.children].flatMap((child) => {
    if (!(child instanceof HTMLElement) || !isVisible(child)) return [];
    if (child.matches('h1, h2, h3, h4, h5, h6, [role="heading"]')) return [];
    const text = cleanText(child.innerText || child.textContent);
    if (!text) return [];
    const hasAriaLabel = [...child.querySelectorAll('[aria-label]')].some(
      (element) =>
        !element.closest('[aria-hidden="true"]') &&
        /\d/.test(cleanText(element.getAttribute('aria-label'))),
    );
    return [{ text, hasAriaLabel }];
  });
}

function looksLikeSalary(text: string): boolean {
  return (
    /\b(?:rp|idr|usd|sgd|myr|eur|gbp|aud|jpy|php|thb|vnd|inr)\b\.?\s*\d/i.test(
      text,
    ) ||
    /[$€£¥₩₹]\s*\d/.test(text) ||
    /\d[\d.,]*\s*(?:\/\s*(?:hour|day|week|month|year)|a\s+(?:hour|day|week|month|year)|per\s+(?:hour|day|week|month|year)|an?\s+(?:hour|month|year)|monthly|yearly|hourly|weekly|daily)/i.test(
      text,
    ) ||
    /\b(?:gaji|upah)\b/i.test(text)
  );
}

function looksLikeEmploymentType(text: string): boolean {
  return text.length <= 60 && EMPLOYMENT_TYPE_PATTERN.test(text);
}

function summaryFields(doc: Document): IndeedSummaryFields {
  const root = indeedDetailsRoot(doc);
  const rows = summaryRows(root);
  let salary = '';
  let employmentType = '';
  let location = '';

  for (const row of rows) {
    if (
      !salary &&
      (looksLikeSalary(row.text) || row.hasAriaLabel) &&
      !looksLikeEmploymentType(row.text)
    ) {
      salary = row.text;
      continue;
    }
    if (!employmentType && looksLikeEmploymentType(row.text)) {
      employmentType = row.text;
      continue;
    }
    if (!location) location = row.text;
  }

  return { salary, employmentType, location };
}

function salaryFallback(doc: Document): string {
  return summaryFields(doc).salary;
}

function employmentTypeFallback(doc: Document): string {
  return summaryFields(doc).employmentType;
}

function metadataLocation(doc: Document): string {
  const root = indeedDetailsRoot(doc);
  const metadata = root.querySelector('[data-testid="company-info-metadata"]');
  if (!(metadata instanceof HTMLElement) || !isVisible(metadata)) return '';
  const companyText = cleanText(
    metadata.querySelector('a[href*="/cmp/"]')?.textContent,
  );
  const candidates = [...metadata.querySelectorAll('div[dir="ltr"]')]
    .filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement && isVisible(element),
    )
    .map((element) => cleanText(element.textContent))
    .filter(
      (text) =>
        text.length > 0 &&
        text !== '·' &&
        text !== '•' &&
        text !== '-' &&
        !/^\d(?:\.\d+)?$/.test(text) &&
        text !== companyText,
    );
  return candidates.at(-1) ?? '';
}

function locationFallback(doc: Document): string {
  return summaryFields(doc).location || metadataLocation(doc);
}

function jobKeyFromUrl(raw: string): string {
  try {
    const base =
      typeof location !== 'undefined' ? location.href : 'https://www.indeed.com';
    const parsed = new URL(raw, base);
    for (const key of ['jk', 'vjk', 'fromjk']) {
      const value = parsed.searchParams.get(key)?.trim();
      if (value && /^[\w-]+$/.test(value)) return value;
    }
  } catch {
    // Fall through to the raw-string match below.
  }
  const match = raw.match(/[?&](?:fromjk|jk|vjk)=([\w-]+)/i);
  return match?.[1] ?? '';
}

function canonicalIndeedUrl(raw: string, key: string): string {
  try {
    const origin = new URL(raw).origin;
    return `${origin}/viewjob?jk=${encodeURIComponent(key)}`;
  } catch {
    return `https://www.indeed.com/viewjob?jk=${encodeURIComponent(key)}`;
  }
}

export function normalizeIndeedUrl(raw: string): string {
  const key = jobKeyFromUrl(raw);
  return key ? canonicalIndeedUrl(raw, key) : raw;
}

function resolveIndeedJobUrl(doc: Document, url: string): string {
  if (splitViewTitle(doc)) {
    const root = indeedDetailsRoot(doc);
    const selectors = [
      '[data-testid="company-info-metadata"] a[href*="fromjk="]',
      'a[href*="fromjk="]',
      'a[href*="jk="]',
      'a[href]',
    ];
    for (const selector of selectors) {
      for (const link of visibleElements(root, selector)) {
        const key = jobKeyFromUrl(link.getAttribute('href') ?? '');
        if (key) return canonicalIndeedUrl(url, key);
      }
    }
    for (const link of root.querySelectorAll('a[href]')) {
      const key = jobKeyFromUrl(link.getAttribute('href') ?? '');
      if (key) return canonicalIndeedUrl(url, key);
    }
  }

  const currentKey = jobKeyFromUrl(url);
  return currentKey ? canonicalIndeedUrl(url, currentKey) : url;
}

export const indeed = createAdapter({
  id: 'indeed',
  jobUrlPattern: /viewjob\?jk=|\/job\/|\/m\/viewjob\?jk=/i,
  isJobPage(doc, url) {
    try {
      if (/viewjob\?jk=|\/job\/|\/m\/viewjob\?jk=/i.test(url)) return true;
    } catch {
      // Fall through to DOM detection.
    }
    return Boolean(splitViewTitle(doc));
  },
  detailsRoot: indeedDetailsRoot,
  resolveJobUrl: resolveIndeedJobUrl,
  normalizeJobUrl: normalizeIndeedUrl,
  title: [
    '[data-testid="vj-job-title"]',
    '[data-testid="vj-job-title-compact"]',
    '#jobTitle',
    'h1[data-testid="jobsearch-JobInfoHeader-title"]',
    'h1.jobsearch-JobInfoHeader-title',
    'h1',
  ],
  company: [
    '[data-testid="company-info-metadata"] a[href*="/cmp/"]',
    '[data-testid="inlineHeader-companyName"]',
    '[data-testid="jobsearch-JobInfoHeader-companyName"]',
    '.jobsearch-CompanyInfoContainer a',
    '[data-company-name="true"]',
  ],
  location: [
    '[data-testid="inlineHeader-companyLocation"]',
    '[data-testid="jobsearch-JobInfoHeader-companyLocation"]',
    '#jobLocationText',
  ],
  salary: [
    '#salaryInfoAndJobType',
    '[data-testid="attribute_snippet_testid"]',
    '[class*="salary"]',
  ],
  description: [
    '[data-testid="viewjob-job-content"] .simple-job-description-html',
    '.simple-job-description-html',
    '#jobDescriptionText',
    '.jobsearch-JobComponent-description',
  ],
  postedAt: [
    '[data-testid="jobsearch-JobInfoHeader-relativePostingDate"]',
    'time',
  ],
  salaryFallback,
  employmentTypeFallback,
  locationFallback,
});
