export function cleanText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

export function textOf(element: Element | null | undefined): string {
  if (!element) return '';
  return cleanText((element as HTMLElement).innerText ?? element.textContent);
}

export function blockTextOf(element: Element | null | undefined): string {
  if (!element) return '';
  return ((element as HTMLElement).innerText ?? element.textContent ?? '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function firstElement(
  doc: ParentNode,
  selectors: string[],
): HTMLElement | null {
  let fallback: HTMLElement | null = null;
  for (const selector of selectors) {
    try {
      for (const element of doc.querySelectorAll(selector)) {
        if (!(element instanceof HTMLElement)) continue;
        if (isVisible(element)) return element;
        if (!fallback) fallback = element;
      }
    } catch {
      // Ignore invalid selectors from a stale adapter.
    }
  }
  return fallback;
}

export function firstText(doc: ParentNode, selectors: string[]): string {
  let fallback = '';
  for (const selector of selectors) {
    try {
      for (const element of doc.querySelectorAll(selector)) {
        const text = textOf(element);
        if (!text) continue;
        if (element instanceof HTMLElement && isVisible(element)) return text;
        if (!fallback) fallback = text;
      }
    } catch {
      // Ignore invalid selectors from a stale adapter.
    }
  }
  return fallback;
}

export function metaContent(doc: Document, key: string): string {
  const element =
    doc.querySelector(`meta[property="${key}"]`) ??
    doc.querySelector(`meta[name="${key}"]`);
  return cleanText(element?.getAttribute('content'));
}

export function absoluteUrl(href: string, base?: string): string {
  try {
    return new URL(
      href,
      base ?? (typeof location !== 'undefined' ? location.href : undefined),
    ).toString();
  } catch {
    return href;
  }
}

export function stripHtml(html: string): string {
  if (!html) return '';
  if (!/[<>&]/.test(html)) return cleanText(html);
  try {
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    parsed.querySelectorAll('script,style,noscript').forEach((node) => node.remove());
    parsed
      .querySelectorAll('br,p,li,div,h1,h2,h3,h4,h5,h6')
      .forEach((node) => node.append(' '));
    return (parsed.body.textContent ?? '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } catch {
    return cleanText(html.replace(/<[^>]+>/g, ' '));
  }
}

export function isVisible(element: HTMLElement): boolean {
  if (!element.isConnected) return false;
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (style && (style.display === 'none' || style.visibility === 'hidden')) {
    return false;
  }
  const rect = element.getBoundingClientRect();
  return rect.width > 2 && rect.height > 2;
}
