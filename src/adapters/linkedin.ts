import { createAdapter } from './base';

export const linkedin = createAdapter({
  id: 'linkedin',
  hostPattern: /(^|\.)linkedin\.com$/i,
  jobUrlPattern: /\/jobs\/view\/\d+/i,
  title: [
    '.job-detail-title',
    '.top-card-layout__title',
    'h1.t-24',
    'h1',
  ],
  company: [
    '.topcard__org-name-link',
    '.top-card-layout__second-subline a',
    '.job-detail-company',
  ],
  location: [
    '.topcard__flavor--bullet',
    '.job-detail-location',
    '.job-details-jobs-unified-top-card__bullet',
  ],
  salary: [
    '.jobs-details__salary',
    '.compensation__salary',
    '.job-details-jobs-unified-top-card__salary-info',
  ],
  description: [
    '.jobs-description__content',
    '.job-detail-description',
    '#job-details',
    '.description__text',
  ],
  postedAt: ['span.posted-time-ago__text', '.job-details-jobs-unified-top-card__posted-date'],
  apply: [
    'button.jobs-apply-button',
    '.jobs-apply-button',
    'button[aria-label*="Easy Apply"]',
  ],
  search: {
    hrefPattern: /\/jobs\/view\/\d+/i,
    cardSelectors: [
      'li[data-occludable-job-id]',
      '.job-card-container',
      '.base-search-card',
      'li',
    ],
    titleSelectors: [
      '.job-card-list__title--link',
      '.base-search-card__title',
      'a[href*="/jobs/view/"]',
    ],
    companySelectors: [
      '.artdeco-entity-lockup__subtitle',
      '.base-search-card__subtitle',
      '[class*="company"]',
    ],
    locationSelectors: [
      '.job-card-container__metadata-item',
      '.job-search-card__location',
    ],
    salarySelectors: ['.job-search-card__salary-info'],
    snippetSelectors: [],
    limit: 30,
  },
});
