import { PLATFORM_HOSTS } from '~/lib/constants';
import type { JobContext, Platform } from '~/lib/types';
import { blockTextOf, firstElement, firstText } from '~/adapters/dom';
import { jsonLdJob, mergeJob } from '~/adapters/jsonld';
import type { PlatformAdapter } from '~/adapters/types';

export interface AdapterConfig {
  id: Exclude<Platform, 'generic'>;
  jobUrlPattern?: RegExp;
  title: string[];
  company: string[];
  location: string[];
  salary: string[];
  description: string[];
  postedAt?: string[];
  companyFallback?: (doc: Document) => string;
  locationFallback?: (doc: Document) => string;
  descriptionFallback?: (doc: Document) => string;
  normalizeJobUrl?: (url: string) => string;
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
  };
}
