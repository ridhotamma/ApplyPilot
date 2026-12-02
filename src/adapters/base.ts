import type { JobContext, Platform } from '../lib/types';
import type { FillPayload, FillReport } from '../lib/types';
import type { CardExtractionOptions, PlatformAdapter } from './shared';
import {
  anchorsToCards,
  blockTextOf,
  dedupeCards,
  externalAtsFor,
  fillForm,
  findApplyButton,
  firstElement,
  firstText,
  isVisible,
  jsonLdJob,
  mergeJob,
} from './shared';

export interface AdapterConfig {
  id: Exclude<Platform, 'generic'>;
  hostPattern: RegExp;
  jobUrlPattern?: RegExp;
  title: string[];
  company: string[];
  location: string[];
  salary: string[];
  description: string[];
  postedAt?: string[];
  apply?: string[];
  companyFallback?: (doc: Document) => string;
  locationFallback?: (doc: Document) => string;
  descriptionFallback?: (doc: Document) => string;
  search: CardExtractionOptions;
  normalizeCardUrl?: (url: string) => string;
  normalizeJobUrl?: (url: string) => string;
  afterFill?: (
    doc: Document,
    payload: FillPayload,
    report: FillReport,
  ) => FillReport;
}

export function createAdapter(config: AdapterConfig): PlatformAdapter {
  return {
    id: config.id,

    matches(url: URL): boolean {
      return config.hostPattern.test(url.hostname);
    },

    getJob(doc: Document, url: string): JobContext | null {
      if (config.jobUrlPattern && !config.jobUrlPattern.test(url)) {
        return null;
      }

      const structured = jsonLdJob(doc, url, config.id);

      const title = firstText(doc, config.title);
      const company =
        firstText(doc, config.company) || config.companyFallback?.(doc) || '';
      const location =
        firstText(doc, config.location) || config.locationFallback?.(doc) || '';
      const salary = firstText(doc, config.salary);
      const description =
        blockTextOf(firstElement(doc, config.description)) ||
        config.descriptionFallback?.(doc) ||
        '';
      const postedAt = config.postedAt ? firstText(doc, config.postedAt) : '';

      const primary: Partial<JobContext> = {
        title,
        company,
        location,
        salary,
        description,
        postedAt,
      };

      const jobUrl = config.normalizeJobUrl ? config.normalizeJobUrl(url) : url;
      return mergeJob(config.id, jobUrl, primary, structured ?? {});
    },

    getSearchResults(doc: Document): JobCardLike[] {
      const cards = anchorsToCards(doc, config.id, config.search);
      const normalized = config.normalizeCardUrl
        ? cards.map((card) => ({
            ...card,
            url: config.normalizeCardUrl!(card.url),
          }))
        : cards;
      return dedupeCards(normalized);
    },

    findApplyButton(doc: Document): HTMLElement | null {
      if (config.apply) {
        const specific = firstElement(doc, config.apply);
        if (specific && isVisible(specific)) return specific;
      }
      return findApplyButton(doc);
    },

    isExternalAts(url: URL): string | null {
      return externalAtsFor(url);
    },

    fill(doc: Document, payload) {
      const report = fillForm(doc, payload);
      return config.afterFill
        ? config.afterFill(doc, payload, report)
        : report;
    },
  };
}

type JobCardLike = ReturnType<typeof anchorsToCards>[number];
