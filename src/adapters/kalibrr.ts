import { createAdapter } from '~/adapters/base';
import { blockTextOf, cleanText, isVisible } from '~/adapters/dom';

function kalibrrDetailsRoot(doc: Document): ParentNode {
  for (const page of doc.querySelectorAll('kb-job-page, kb-job-full-page')) {
    if (page instanceof HTMLElement && isVisible(page)) return page;
  }
  return doc;
}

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
  jobUrlPattern: /\/jobs\/[^/?#]+|\/c\/[^/]+\/jobs\//i,
  detailsRoot: kalibrrDetailsRoot,
  title: [
    'kb-job-page h1',
    'kb-job-full-page h1',
    '[data-testid="job-title"]',
    '[class*="JobDetail"] h1',
    '[class*="job-detail"] h1',
    'h1',
  ],
  company: [
    'kb-job-page h2.k-inline-block',
    'kb-job-page h2[class*="k-inline-block"]',
    '[data-testid="company-name"]',
    '[class*="CompanyName"]',
    'a[href*="/c/"]',
  ],
  location: [
    'kb-job-page li a[href*="/job-board/l/"]',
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
  postedAt: [
    'kb-job-page .k-metadata-width p',
    '[data-testid="job-posted-date"]',
    'time',
  ],
  employmentType: [
    'kb-job-page li a[href*="/job-board/t/"]',
  ],
  descriptionFallback: descriptionFromHeading,
  locationFallback: locationFromHeader,
  normalizeJobUrl: stripLocale,
});
