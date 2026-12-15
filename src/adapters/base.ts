import { PLATFORM_HOSTS } from '~/lib/constants';
import type {
  FillPayload,
  FillReport,
  JobCard,
  JobContext,
  Platform,
} from '~/lib/types';
import { externalAtsFor, findApplyButton } from '~/adapters/ats';
import { blockTextOf, firstElement, firstText, isVisible } from '~/adapters/dom';
import { fillForm } from '~/adapters/fill';
import { jsonLdJob, mergeJob } from '~/adapters/jsonld';
import { anchorsToCards, dedupeCards } from '~/adapters/search';
import type { CardExtractionOptions, PlatformAdapter } from '~/adapters/types';

export interface AdapterConfig {
  id: Exclude<Platform, 'generic'>;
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
      return PLATFORM_HOSTS[config.id].test(url.hostname);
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

    getSearchResults(doc: Document): JobCard[] {
      const cards = anchorsToCards(doc, config.id, config.search);
      const normalize = config.normalizeCardUrl;
      const normalized = normalize
        ? cards.map((card) => ({ ...card, url: normalize(card.url) }))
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
