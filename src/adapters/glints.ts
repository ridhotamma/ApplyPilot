import { createAdapter } from './base';

export const glints = createAdapter({
  id: 'glints',
  hostPattern: /(^|\.)glints\.com$/i,
  jobUrlPattern: /\/opportunities\/jobs\/|\/jobs\/[^/?#]+/i,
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
  location: [
    '[data-testid="job-location"]',
    '[class*="JobLocation"]',
    '[class*="Location"]',
    '[class*="OpportunityInfo"]',
  ],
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
  apply: [
    'button[data-testid="apply-button"]',
    'button[data-testid="job-apply-button"]',
    'a[data-testid="apply-button"]',
    'a[href*="/apply"]',
  ],
  search: {
    hrefPattern: /\/opportunities\/jobs\/|\/jobs\/[^/?#]+/i,
    cardSelectors: [
      '[data-testid="job-card"]',
      '[class*="CompactJobCard"]',
      '[class*="JobCard"]',
      'article',
    ],
    titleSelectors: ['h2', 'h3', '[class*="JobTitle"]'],
    companySelectors: [
      '[data-testid="company-name"]',
      'a[href*="/companies/"]',
      '[class*="CompanyName"]',
      '[class*="CompanyLink"]',
    ],
    locationSelectors: [
      '[data-testid="job-location"]',
      '[class*="OpportunityInfo"]',
      '[class*="Location"]',
    ],
    salarySelectors: [
      '[data-testid="job-salary"]',
      '[class*="Salary"]',
      '[class*="NotDisclosed"]',
    ],
    snippetSelectors: ['[class*="description"]', 'p'],
    limit: 40,
  },
});
