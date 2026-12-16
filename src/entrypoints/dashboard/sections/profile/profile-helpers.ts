import type { FieldErrors } from '~/lib/validation';

export function linesToList(value: string): string[] {
  return value.split('\n');
}

export function listToLines(values: string[]): string {
  return values.join('\n');
}

export function normalizeTags(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const value of values) {
    for (const part of value.split(',')) {
      const tag = part.trim();
      if (!tag) continue;
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      tags.push(tag);
    }
  }
  return tags;
}

export function patchById<T extends { id: string }>(
  items: T[],
  id: string,
  patch: Partial<T>,
): T[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function removeById<T extends { id: string }>(items: T[], id: string): T[] {
  return items.filter((item) => item.id !== id);
}

export function firstError(
  errors: FieldErrors,
  prefix: string,
): string | undefined {
  for (const [key, message] of Object.entries(errors)) {
    if (key.startsWith(prefix)) return message;
  }
  return undefined;
}

export function formatDateRange(
  start: string | undefined,
  end: string | undefined,
): string {
  const from = start?.trim() ?? '';
  const to = end?.trim() ?? '';
  if (from && to) return `${from} – ${to}`;
  return from || to;
}

export function excerpt(value: string, max = 110): string {
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1)}…`;
}
