import { createAdapter } from './base';

export const jobstreet = createAdapter({
  id: 'jobstreet',
  hostPattern: /(^|\.)jobstreet\.(co\.id|com|com\.my|com\.sg)$/i,
  jobUrlPattern: /\/job\/[^/?#]+/i,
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
  apply: [
    'a[data-automation="job-detail-apply"]',
    'button[data-automation="job-detail-apply"]',
    'a[data-automation="job-detail-apply-link"]',
  ],
  search: {
    hrefPattern: /\/job\/[^/?#]+/i,
    cardSelectors: [
      'article[data-automation="normalJob"]',
      '[data-automation="jobCard"]',
      'article',
    ],
    titleSelectors: ['a[data-automation="jobTitle"]', 'h3', 'h2'],
    companySelectors: [
      '[data-automation="jobCompany"]',
      '[data-automation="advertiser-name"]',
      '[class*="company"]',
    ],
    locationSelectors: [
      '[data-automation="jobLocation"]',
      '[data-automation="jobCardLocation"]',
    ],
    salarySelectors: [
      '[data-automation="jobSalary"]',
      '[data-automation="jobCardSalary"]',
    ],
    snippetSelectors: [
      '[data-automation="jobShortDescription"]',
      '[data-automation="jobCardDescription"]',
    ],
    limit: 40,
  },
  afterFill(doc, _payload, report) {
    if (
      doc.querySelector('#resume-fileFile') ||
      doc.querySelector('#coverLetter-fileFile')
    ) {
      report.warnings.push(
        'JobStreet document step: confirm the generated CV is selected under Resumé, choose the uploaded cover letter (or "Tulis surat lamaran"), then click Lanjut yourself.',
      );
    }
    return report;
  },
});
