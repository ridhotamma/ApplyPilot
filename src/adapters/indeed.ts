import { createAdapter } from './base';

export const indeed = createAdapter({
  id: 'indeed',
  hostPattern: /(^|\.)indeed\.com$/i,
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
  apply: [
    '#applyButtonLinkContainer button',
    '.jobsearch-IndeedApplyButton',
    'button[id*="apply"]',
    'a[id*="apply"]',
  ],
  search: {
    hrefPattern: /viewjob\?jk=|\/rc\/clk\?jk=|\/job\//i,
    cardSelectors: [
      '[data-testid="slider_container"]',
      '.job_seen_beacon',
      'li',
    ],
    titleSelectors: ['h2.jobTitle a', 'a[data-testid="jobTitle"]', 'h2 a'],
    companySelectors: ['[data-testid="company-name"]', '.companyName'],
    locationSelectors: ['[data-testid="text-location"]', '.companyLocation'],
    salarySelectors: [
      '.salary-snippet-container',
      '[data-testid="attribute_snippet_testid"]',
    ],
    snippetSelectors: [
      '.job-snippet',
      '[data-testid="job-snippet"]',
      '[data-testid="belowJobSnippet"]',
    ],
    limit: 40,
  },
  normalizeCardUrl(url: string): string {
    try {
      const parsed = new URL(url);
      if (parsed.pathname.includes('/rc/clk')) {
        const jk = parsed.searchParams.get('jk');
        if (jk) return `${parsed.origin}/viewjob?jk=${jk}`;
      }
    } catch {
      // Keep the original URL.
    }
    return url;
  },
});
