import { createAdapter } from './base';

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
  apply: [
    '[data-testid="apply-button"]',
    'button[class*="apply"]',
    'a[class*="apply"]',
  ],
  search: {
    hrefPattern: /\/jobs\/[^/?#]+|\/c\/[^/]+\/jobs\//i,
    cardSelectors: [
      '[class*="job-card"]',
      '[class*="JobCard"]',
      'article',
      'li',
    ],
    titleSelectors: ['h2', 'h3', '[class*="title"]'],
    companySelectors: ['[class*="company"]', 'a[href*="/c/"]'],
    locationSelectors: ['[class*="location"]'],
    salarySelectors: ['[class*="salary"]'],
    snippetSelectors: ['[class*="description"]'],
    limit: 30,
  },
});
