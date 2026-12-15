import { PLATFORM_HOSTS, atsLabelForHostname } from '~/lib/constants';
import { cleanText, isVisible } from '~/adapters/dom';

export function findApplyButton(doc: Document): HTMLElement | null {
  const pattern =
    /^(apply( now| for this job| to this job)?|easy apply|lamar( sekarang)?|apply job|lihat lowongan|apply on employer site)$/i;
  const candidates = [
    ...doc.querySelectorAll<HTMLElement>('a, button, [role="button"]'),
  ];

  for (const candidate of candidates) {
    if (!isVisible(candidate)) continue;
    if (
      candidate instanceof HTMLButtonElement &&
      (candidate.disabled || candidate.getAttribute('aria-disabled') === 'true')
    ) {
      continue;
    }
    const label = cleanText(candidate.innerText || candidate.getAttribute('aria-label'));
    if (label.length === 0 || label.length > 40) continue;
    if (pattern.test(label)) return candidate;
  }
  return null;
}

export function isApplyClickSafe(element: HTMLElement): {
  ok: boolean;
  reason?: string;
} {
  const anchor = element.closest('a') as HTMLAnchorElement | null;
  if (anchor?.href) {
    try {
      const external = externalAtsFor(new URL(anchor.href));
      if (external) {
        return { ok: true, reason: `Opens external site (${external})` };
      }
    } catch {
      // Invalid href; treat it as a normal click.
    }
    return { ok: true };
  }

  if (element instanceof HTMLButtonElement && element.type === 'submit') {
    const form = element.closest('form');
    if (form) {
      const fieldCount = form.querySelectorAll(
        'input:not([type="hidden"]), textarea, select',
      ).length;
      if (fieldCount > 3) {
        return {
          ok: false,
          reason:
            'That Apply control submits a form with several fields. Click it yourself, then use "Fill this form".',
        };
      }
    }
  }
  return { ok: true };
}

export function externalAtsFor(url: URL): string | null {
  const known = atsLabelForHostname(url.hostname);
  if (known) return known;

  const isJobPlatform = Object.values(PLATFORM_HOSTS).some((pattern) =>
    pattern.test(url.hostname),
  );
  if (!isJobPlatform && /job|career|apply|vacanc|position|lowongan/i.test(url.pathname)) {
    return url.hostname.replace(/^www\./, '');
  }
  return null;
}
