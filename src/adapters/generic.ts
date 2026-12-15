import type { JobCard, JobContext } from '~/lib/types';
import { externalAtsFor, findApplyButton } from '~/adapters/ats';
import {
  blockTextOf,
  firstElement,
  firstText,
  metaContent,
} from '~/adapters/dom';
import { fillForm } from '~/adapters/fill';
import { jsonLdJob, largestTextBlock, mergeJob } from '~/adapters/jsonld';
import { anchorsToCards, dedupeCards } from '~/adapters/search';
import type { PlatformAdapter } from '~/adapters/types';

export const generic: PlatformAdapter = {
  id: 'generic',

  matches(): boolean {
    return true;
  },

  getJob(doc: Document, url: string): JobContext | null {
    const structured = jsonLdJob(doc, url, 'generic');

    const title =
      firstText(doc, ['h1', '[class*="job-title" i]', '[data-testid*="job-title" i]']) ||
      metaContent(doc, 'og:title') ||
      doc.title;

    const company =
      firstText(doc, [
        '[itemprop="hiringOrganization"]',
        '[class*="company-name" i]',
        '[data-testid*="company" i]',
        '[class*="company" i]',
      ]) || metaContent(doc, 'og:site_name');

    const location = firstText(doc, [
      '[itemprop="jobLocation"]',
      '[class*="job-location" i]',
      '[data-testid*="location" i]',
      '[class*="location" i]',
    ]);

    const salary = firstText(doc, [
      '[class*="salary" i]',
      '[data-testid*="salary" i]',
    ]);

    const selectorDescription = blockTextOf(
      firstElement(doc, [
        '[class*="job-description" i]',
        '[id*="job-description" i]',
        '[class*="description" i]',
        'article',
      ]),
    );
    const bodyDescription = largestTextBlock(doc);
    const description =
      selectorDescription.length >= bodyDescription.length
        ? selectorDescription
        : bodyDescription;

    return mergeJob(
      'generic',
      url,
      { title, company, location, salary, description },
      structured ?? {},
    );
  },

  getSearchResults(doc: Document): JobCard[] {
    return dedupeCards(
      anchorsToCards(doc, 'generic', {
        hrefPattern: /(job|career|lowongan|vacanc|position|opportunit)/i,
        cardSelectors: ['article', 'li', '[class*="card" i]'],
        titleSelectors: ['h2', 'h3', '[class*="title" i]'],
        companySelectors: ['[class*="company" i]', '[class*="employer" i]'],
        locationSelectors: ['[class*="location" i]'],
        salarySelectors: ['[class*="salary" i]'],
        snippetSelectors: ['[class*="description" i]', 'p'],
        limit: 25,
      }),
    );
  },

  findApplyButton(doc: Document): HTMLElement | null {
    return findApplyButton(doc);
  },

  isExternalAts(url: URL): string | null {
    return externalAtsFor(url);
  },

  fill(doc: Document, payload) {
    return fillForm(doc, payload);
  },
};
