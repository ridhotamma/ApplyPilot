import { createAdapter } from './base';
import { blockTextOf, cleanText } from './shared';

function descriptionFromHeading(doc: Document): string {
  const heading = [...doc.querySelectorAll('h2, h3, h4')].find((element) =>
    /^(deskripsi pekerjaan|job description)$/i.test(
      element.textContent?.trim() ?? '',
    ),
  );
  const container = heading?.parentElement;
  if (!container) return '';

  return blockTextOf(container)
    .replace(/^(deskripsi pekerjaan|job description)\s*/i, '')
    .trim();
}

function locationFromHeader(doc: Document): string {
  const header = doc.querySelector('h1')?.parentElement;
  if (!header) return '';
  const spans = [...header.querySelectorAll('span')];
  const match = spans
    .map((span) => cleanText(span.textContent))
    .find((text) => text.length < 80 && /,\s*\S/.test(text));
  return match ?? '';
}

function stripLocale(url: string): string {
  return url.replace(
    /^(https?:\/\/[^/]+)\/(?:id-ID|en-US|en-GB|en-AU|en-SG|en-PH)\//i,
    '$1/',
  );
}

export const kalibrr = createAdapter({
  id: 'kalibrr',
  hostPattern: /(^|\.)kalibrr\.com$/i,
  jobUrlPattern: /\/jobs\/[^/?#]+|\/c\/[^/]+\/jobs\//i,
  title: [
    '[data-testid="job-title"]',
    '[class*="JobDetail"] h1',
    '[class*="job-detail"] h1',
    'h1',
  ],
  company: [
    '[data-testid="company-name"]',
    '[class*="CompanyName"]',
    'a[href*="/c/"]',
  ],
  location: [
    '[data-testid="job-location"]',
    '[class*="JobLocation"]',
    '[class*="location"]',
  ],
  salary: ['[data-testid="job-salary"]', '[class*="Salary"]', '[class*="salary"]'],
  description: [
    '[class*="job-description"]',
    '[class*="JobDescription"]',
    '#job-description',
    'article',
  ],
  descriptionFallback: descriptionFromHeading,
  locationFallback: locationFromHeader,
  normalizeJobUrl: stripLocale,
  normalizeCardUrl: stripLocale,
  apply: [
    '[data-testid="apply-button"]',
    'button[class*="apply"]',
    'a[class*="apply"]',
  ],
  search: {
    hrefPattern: /\/jobs\/[^/?#]+|\/c\/[^/]+\/jobs\//i,
    cardSelectors: [
      'div.k-group.k-rounded-lg',
      '[class*="job-card"]',
      '[class*="JobCard"]',
      'article',
      'li',
    ],
    titleSelectors: ['h2', 'h3', '[class*="title"]'],
    companySelectors: [
      'a[href*="/jobs?"]',
      'a.k-text-subdued',
      '[class*="company"]',
      'a[href*="/c/"]',
    ],
    locationSelectors: ['span.k-text-gray-500', '[class*="location"]'],
    salarySelectors: ['p.k-text-gray-500', '[class*="salary"]'],
    snippetSelectors: ['[class*="description"]'],
    limit: 30,
  },
});
