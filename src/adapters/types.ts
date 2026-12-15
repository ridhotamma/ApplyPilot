import type {
  FillPayload,
  FillReport,
  JobCard,
  JobContext,
  Platform,
} from '~/lib/types';

export interface PlatformAdapter {
  id: Platform;
  matches(url: URL): boolean;
  getJob(doc: Document, url: string): JobContext | null;
  getSearchResults(doc: Document): JobCard[];
  findApplyButton(doc: Document): HTMLElement | null;
  isExternalAts(url: URL): string | null;
  fill(doc: Document, payload: FillPayload): FillReport;
}

export interface CardExtractionOptions {
  hrefPattern: RegExp;
  titleSelectors?: string[];
  companySelectors?: string[];
  locationSelectors?: string[];
  salarySelectors?: string[];
  snippetSelectors?: string[];
  cardSelectors?: string[];
  limit?: number;
}
