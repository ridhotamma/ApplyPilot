import { createAdapter } from '~/adapters/base';

export const glints = createAdapter({
  id: 'glints',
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
});
