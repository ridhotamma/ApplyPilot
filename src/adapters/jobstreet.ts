import { createAdapter } from '~/adapters/base';

export function normalizeJobstreetUrl(raw: string): string {
  try {
    const url = new URL(raw);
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

export const jobstreet = createAdapter({
  id: 'jobstreet',
  jobUrlPattern: /\/job\/[^/?#]+/i,
  normalizeJobUrl: normalizeJobstreetUrl,
  title: [
    'h1[data-automation="job-detail-title"]',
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
    '[data-automation="jobListingDate"]',
    'time',
  ],
});
