import { createAdapter } from '~/adapters/base';
import { isVisible } from '~/adapters/dom';

function glintsDetailsRoot(doc: Document): ParentNode {
  for (const main of doc.querySelectorAll('main')) {
    if (!(main instanceof HTMLElement) || !isVisible(main)) continue;
    const title = main.querySelector(
      '[data-testid="job-title"], [class*="JobTitle"], h1',
    );
    if (title instanceof HTMLElement && isVisible(title)) return main;
  }
  return doc;
}

export const glints = createAdapter({
  id: 'glints',
  jobUrlPattern: /\/opportunities\/jobs\/|\/jobs\/[^/?#]+/i,
  detailsRoot: glintsDetailsRoot,
  title: [
    '[data-testid="job-title"]',
    '[class*="JobTitle"]',
    'h1',
  ],
  company: [
    '[data-testid="company-name"]',
    'a[href*="/companies/"]',
    '[class*="CompanyName"]',
    '[class*="company-name"]',
  ],
  location: [],
  salary: [
    '[data-testid="job-salary"]',
    '[class*="Salary"]',
    '[class*="NotDisclosed"]',
  ],
  description: [
    '[data-testid="job-description"]',
    '[class*="JobDescription"]',
    '#job-description',
    'article',
  ],
  postedAt: ['[data-testid="job-posted-date"]', 'time'],
});
