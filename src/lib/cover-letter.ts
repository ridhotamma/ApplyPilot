import type { CoverLetter } from '~/lib/types';

export function coverLetterText(letter: CoverLetter): string {
  return [
    letter.greeting.trim(),
    ...letter.paragraphs.map((paragraph) => paragraph.replace(/\s+/g, ' ').trim()),
    letter.closing.trim(),
  ]
    .filter(Boolean)
    .join('\n\n');
}
