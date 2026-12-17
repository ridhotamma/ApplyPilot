import { createAdapter } from '~/adapters/base';
import { cleanText, isVisible } from '~/adapters/dom';

function isVisibleTextElement(element: Element): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    isVisible(element) &&
    cleanText(element.textContent).length > 0
  );
}

function visibleElements(
  root: ParentNode,
  selector: string,
): HTMLElement[] {
  return [...root.querySelectorAll(selector)].filter(isVisibleTextElement);
}

function jobstreetTitleElement(doc: Document): HTMLElement | null {
  return (
    visibleElements(doc, '[data-automation="job-detail-title"]')[0] ?? null
  );
}

function jobstreetDetailRoot(doc: Document): ParentNode {
  const title = jobstreetTitleElement(doc);
  if (title) {
    const container = title.closest(
      '[data-automation="splitViewJobDetailsWrapper"], [data-automation="jobDetailsPage"]',
    );
    if (container instanceof HTMLElement && isVisible(container)) {
      return container;
    }

    let ancestor = title.parentElement;
    while (ancestor && ancestor !== doc.body) {
      const description = ancestor.querySelector(
        '[data-automation="jobAdDetails"]',
      );
      if (
        description instanceof HTMLElement &&
        isVisible(description)
      ) {
        return ancestor;
      }
      ancestor = ancestor.parentElement;
    }
  }

  for (const selector of [
    '[data-automation="splitViewJobDetailsWrapper"]',
    '[data-automation="jobDetailsPage"]',
  ]) {
    for (const candidate of doc.querySelectorAll(selector)) {
      if (candidate instanceof HTMLElement && isVisible(candidate)) {
        return candidate;
      }
    }
  }
  return doc;
}

export function normalizeJobstreetUrl(raw: string): string {
  try {
    const url = new URL(raw);
    const pathMatch = url.pathname.match(
      /^(.*\/job\/[^/?#]+)(?:\/.*)?$/i,
    );
    if (pathMatch?.[1]) {
      url.pathname = pathMatch[1];
      url.search = '';
      url.hash = '';
      if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
        url.pathname = url.pathname.slice(0, -1);
      }
      return url.toString();
    }

    const queryJobId = url.searchParams.get('jobId')?.trim();
    if (queryJobId && /^[\w-]+$/.test(queryJobId)) {
      const firstSegment = url.pathname.split('/').filter(Boolean)[0] ?? '';
      const localePrefix = /^[a-z]{2}(?:-[a-z]{2})?$/i.test(firstSegment)
        ? `/${firstSegment}`
        : '';
      return `${url.origin}${localePrefix}/job/${encodeURIComponent(queryJobId)}`;
    }

    url.search = '';
    url.hash = '';
    if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
      url.pathname = url.pathname.slice(0, -1);
    }
    return url.toString();
  } catch {
    return raw;
  }
}

function resolveJobstreetJobUrl(doc: Document, url: string): string {
  const root = jobstreetDetailRoot(doc);
  const applyLink =
    visibleElements(root, 'a[data-automation="job-detail-apply"]')[0] ??
    visibleElements(root, 'a[href*="/job/"]')[0];
  if (applyLink) {
    const href = applyLink.getAttribute('href');
    if (href) {
      try {
        return normalizeJobstreetUrl(new URL(href, url).toString());
      } catch {
        // Fall back to the page URL below.
      }
    }
  }
  return normalizeJobstreetUrl(url);
}

export const jobstreet = createAdapter({
  id: 'jobstreet',
  jobUrlPattern: /\/job\/[^/?#]+/i,
  isJobPage(doc, url) {
    try {
      if (/\/job\/[^/?#]+/i.test(new URL(url).pathname)) return true;
    } catch {
      // Fall through to DOM detection.
    }
    return Boolean(jobstreetTitleElement(doc));
  },
  detailsRoot: jobstreetDetailRoot,
  resolveJobUrl: resolveJobstreetJobUrl,
  normalizeJobUrl: normalizeJobstreetUrl,
  title: [
    '[data-automation="job-detail-title"]',
    'h1',
  ],
  company: [
    '[data-automation="advertiser-name"]',
    '[data-automation="job-detail-company"]',
    'a[data-automation="advertiser-name"]',
  ],
  location: [
    '[data-automation="job-detail-location"]',
    '[data-automation="job-detail-location-label"]',
    '[data-automation="jobLocation"]',
  ],
  salary: [
    '[data-automation="job-detail-salary"]',
    '[data-automation="job-detail-salary-label"]',
    '[data-automation="jobSalary"]',
  ],
  description: [
    '[data-automation="jobAdDetails"]',
    '[data-automation="jobDescription"]',
    '[data-automation="job-detail-description"]',
    '#jobDescription',
    '[class*="jobDescription"]',
  ],
  postedAt: [
    '[data-automation="job-detail-date"]',
    'time',
  ],
  employmentType: ['[data-automation="job-detail-work-type"]'],
});
