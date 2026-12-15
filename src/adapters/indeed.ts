import { createAdapter } from '~/adapters/base';

export const indeed = createAdapter({
  id: 'indeed',
  jobUrlPattern: /viewjob\?jk=|\/job\/|\/m\/viewjob\?jk=/i,
  title: [
    '#jobTitle',
    'h1[data-testid="jobsearch-JobInfoHeader-title"]',
    'h1.jobsearch-JobInfoHeader-title',
    'h1',
  ],
  company: [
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
  description: ['#jobDescriptionText', '.jobsearch-JobComponent-description'],
  postedAt: ['[data-testid="jobsearch-JobInfoHeader-relativePostingDate"]', 'time'],
});
