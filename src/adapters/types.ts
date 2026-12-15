import type { JobContext, Platform } from '~/lib/types';

export interface PlatformAdapter {
  id: Platform;
  matches(url: URL): boolean;
  getJob(doc: Document, url: string): JobContext | null;
}
