import type { JobCard, Platform } from '~/lib/types';
import { canonicalUrl } from '~/lib/util';
import { absoluteUrl, cleanText, isVisible, textOf } from '~/adapters/dom';
import type { CardExtractionOptions } from '~/adapters/types';

function closestCard(anchor: Element, selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    try {
      const element = anchor.closest(selector);
      if (element instanceof HTMLElement) return element;
    } catch {
      // Ignore stale selectors.
    }
  }
  return anchor.parentElement;
}

function textFromSelectors(
  container: HTMLElement,
  selectors: string[] | undefined,
): string {
  if (!selectors) return '';
  for (const selector of selectors) {
    try {
      const element = container.querySelector(selector);
      const text = textOf(element);
      if (text) return text;
    } catch {
      // Ignore stale selectors.
    }
  }
  return '';
}

export function anchorsToCards(
  doc: Document,
  platform: Platform,
  options: CardExtractionOptions,
): JobCard[] {
  const cards: JobCard[] = [];
  const seen = new Set<string>();
  const anchors = doc.querySelectorAll<HTMLAnchorElement>('a[href]');

  for (const anchor of anchors) {
    if (!isVisible(anchor)) continue;
    const href = anchor.href;
    if (!href || !options.hrefPattern.test(href)) continue;

    const url = canonicalUrl(absoluteUrl(href));
    if (seen.has(url)) continue;

    const title =
      textFromSelectors(anchor.closest<HTMLElement>('*') ?? anchor, options.titleSelectors) ||
      cleanText(anchor.innerText) ||
      cleanText(anchor.getAttribute('aria-label'));
    if (!title || title.length < 4 || title.length > 160) continue;

    const container = closestCard(anchor, options.cardSelectors ?? []);
    if (!container) continue;

    const otherLinkText = [...container.querySelectorAll<HTMLAnchorElement>('a')]
      .filter((link) => !options.hrefPattern.test(link.href))
      .map((link) => cleanText(link.innerText))
      .find(
        (text) =>
          text.length > 1 &&
          text.length < 80 &&
          text.toLowerCase() !== title.toLowerCase(),
      );

    const company =
      textFromSelectors(container, options.companySelectors) ||
      otherLinkText ||
      '';

    seen.add(url);
    cards.push({
      platform,
      url,
      title,
      company,
      location: textFromSelectors(container, options.locationSelectors) || undefined,
      salary: textFromSelectors(container, options.salarySelectors) || undefined,
      snippet: textFromSelectors(container, options.snippetSelectors) || undefined,
    });

    if (cards.length >= (options.limit ?? 40)) break;
  }

  return cards;
}

export function dedupeCards(cards: JobCard[]): JobCard[] {
  const seen = new Set<string>();
  const result: JobCard[] = [];
  for (const card of cards) {
    const key = canonicalUrl(card.url);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ ...card, url: key });
  }
  return result;
}
