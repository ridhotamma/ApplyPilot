import { createAdapter } from '~/adapters/base';

export const linkedin = createAdapter({
  id: 'linkedin',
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
});
