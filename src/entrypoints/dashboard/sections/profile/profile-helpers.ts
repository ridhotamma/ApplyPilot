export function linesToList(value: string): string[] {
  return value.split('\n').map((line) => line.trim());
}

export function listToLines(values: string[]): string {
  return values.join('\n');
}

export function commaToList(value: string): string[] {
  return value.split(',').map((item) => item.trim());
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
