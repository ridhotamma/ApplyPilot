import type { Language } from '~/lib/types';

const INDONESIAN_WORDS = [
  'dan',
  'yang',
  'dengan',
  'untuk',
  'kami',
  'anda',
  'ini',
  'itu',
  'atau',
  'pada',
  'akan',
  'dapat',
  'kerja',
  'pengalaman',
  'persyaratan',
  'tanggung',
  'jawab',
  'mampu',
  'memiliki',
  'dari',
  'adalah',
  'sebagai',
  'bidang',
  'lowongan',
  'gaji',
  'lamaran',
];

const ENGLISH_WORDS = [
  'and',
  'the',
  'with',
  'for',
  'we',
  'you',
  'this',
  'that',
  'or',
  'on',
  'will',
  'can',
  'work',
  'experience',
  'requirements',
  'responsible',
  'have',
  'at',
  'in',
  'from',
  'is',
  'are',
  'as',
  'field',
  'job',
  'salary',
  'application',
];

export function detectLanguage(text: string): Language {
  if (!text || text.trim().length < 40) return 'en';
  const lower = ` ${text.toLowerCase().replace(/[^a-z\u00c0-\u024f\s]/g, ' ')} `;
  let id = 0;
  let en = 0;

  for (const word of INDONESIAN_WORDS) {
    const matches = lower.match(new RegExp(`\\s${word}\\s`, 'g'));
    if (matches) id += matches.length;
  }
  for (const word of ENGLISH_WORDS) {
    const matches = lower.match(new RegExp(`\\s${word}\\s`, 'g'));
    if (matches) en += matches.length;
  }

  if (id >= 4 && id > en * 1.15) return 'id';
  return 'en';
}

export function resolveLanguage(
  text: string,
  mode: 'auto' | 'en' | 'id',
): Language {
  if (mode === 'en' || mode === 'id') return mode;
  return detectLanguage(text);
}
