import { PLATFORM_HOSTS } from '~/lib/constants';
import type { JobContext, Platform } from '~/lib/types';
import { blockTextOf, firstElement, firstText } from '~/adapters/dom';
import { jsonLdJob, mergeJob } from '~/adapters/jsonld';
import type { PlatformAdapter } from '~/adapters/types';

export interface AdapterConfig {
  id: Exclude<Platform, 'generic'>;
  jobUrlPattern?: RegExp;
  isJobPage?: (doc: Document, url: string) => boolean;
  detailsRoot?: (doc: Document) => ParentNode;
  title: string[];
  company: string[];
  location: string[];
  salary: string[];
  description: string[];
  postedAt?: string[];
  employmentType?: string[];
  companyFallback?: (doc: Document) => string;
  locationFallback?: (doc: Document) => string;
  salaryFallback?: (doc: Document) => string;
  employmentTypeFallback?: (doc: Document) => string;
  descriptionFallback?: (doc: Document) => string;
  normalizeJobUrl?: (url: string) => string;
  resolveJobUrl?: (doc: Document, url: string) => string;
}

export function createAdapter(config: AdapterConfig): PlatformAdapter {
  return {
    id: config.id,

    matches(url: URL): boolean {
      return PLATFORM_HOSTS[config.id].test(url.hostname);
    },

    getJob(doc: Document, url: string): JobContext | null {
      if (config.isJobPage) {
        if (!config.isJobPage(doc, url)) return null;
      } else if (config.jobUrlPattern && !config.jobUrlPattern.test(url)) {
        return null;
      }

      const root = config.detailsRoot ? config.detailsRoot(doc) : doc;
      const structured = jsonLdJob(doc, url, config.id);

      const title = firstText(root, config.title);
      const company =
        firstText(root, config.company) || config.companyFallback?.(doc) || '';
      const location =
        firstText(root, config.location) ||
        config.locationFallback?.(doc) ||
        '';
      const salary =
        firstText(root, config.salary) || config.salaryFallback?.(doc) || '';
      const description =
        blockTextOf(firstElement(root, config.description)) ||
        config.descriptionFallback?.(doc) ||
        '';
      const postedAt = config.postedAt ? firstText(root, config.postedAt) : '';
      const employmentType =
        (config.employmentType ? firstText(root, config.employmentType) : '') ||
        config.employmentTypeFallback?.(doc) ||
        '';

      const primary: Partial<JobContext> = {
        title,
        company,
        location,
        salary,
        description,
        postedAt,
        employmentType,
      };

      const jobUrl = config.resolveJobUrl
        ? config.resolveJobUrl(doc, url)
        : config.normalizeJobUrl
          ? config.normalizeJobUrl(url)
          : url;
      return mergeJob(config.id, jobUrl, primary, structured ?? {});
    },
  };
}
