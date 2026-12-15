import { generic } from '~/adapters/generic';
import { glints } from '~/adapters/glints';
import { indeed } from '~/adapters/indeed';
import { jobstreet } from '~/adapters/jobstreet';
import { kalibrr } from '~/adapters/kalibrr';
import { linkedin } from '~/adapters/linkedin';
import type { PlatformAdapter } from '~/adapters/types';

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
    return PLATFORM_ADAPTERS.find((adapter) => adapter.matches(parsed)) ?? generic;
  } catch {
    return generic;
  }
}

export function isSupportedJobUrl(url: string): boolean {
  return adapterForUrl(url).id !== 'generic';
}
