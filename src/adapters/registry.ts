import { generic } from './generic';
import { glints } from './glints';
import { indeed } from './indeed';
import { jobstreet } from './jobstreet';
import { kalibrr } from './kalibrr';
import { linkedin } from './linkedin';
import type { PlatformAdapter } from './shared';

const PLATFORM_ADAPTERS: PlatformAdapter[] = [
  jobstreet,
  glints,
  linkedin,
  kalibrr,
  indeed,
];

export function adapterForUrl(url: string): PlatformAdapter {
  try {
    const parsed = new URL(url);
    return (
      PLATFORM_ADAPTERS.find((adapter) => adapter.matches(parsed)) ?? generic
    );
  } catch {
    return generic;
  }
}

export function isSupportedJobUrl(url: string): boolean {
  return adapterForUrl(url).id !== 'generic';
}
