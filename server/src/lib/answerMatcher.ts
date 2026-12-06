// Answer matching (master doc section 6). Used for gameplay answers, the curator
// "test an answer" box, and when accepted answers are stored (normalized column).

const ORDINALS: Record<string, string> = {
  i: '1', '1': '1', first: '1', 'الاول': '1', 'الاولي': '1',
  ii: '2', '2': '2', second: '2', 'الثاني': '2', 'الثانيه': '2',
  iii: '3', '3': '3', third: '3', 'الثالث': '3', 'الثالثه': '3',
  iv: '4', '4': '4', fourth: '4', 'الرابع': '4', 'الرابعه': '4',
};

// Words removed before comparing (the Arabic ones are written in normalized form).
const STOP_WORDS = new Set([
  'the', 'king', 'queen', 'god', 'goddess', 'statue', 'of', 'pharaoh',
  'الملك', 'الملكه', 'تمثال', 'الاله', 'الالهه',
]);

const SPELLING_FAMILIES: Record<string, string> = {
  ramses: 'ramses',
  ramesses: 'ramses',
  rameses: 'ramses',
};

function normalizeArabic(s: string): string {
  return s
    .replace(/[ً-ٰٟۖ-ۭ]/g, '') // tashkeel and Quranic marks
    .replace(/ـ/g, '') // tatweel
    .replace(/[آأإٱ]/g, 'ا') // آ أ إ ٱ -> ا
    .replace(/ى/g, 'ي') // ى -> ي
    .replace(/ة/g, 'ه'); // ة -> ه
}

function tokens(input: string): string[] {
  let s = input.normalize('NFKC').trim().toLowerCase();
  // Latin diacritics (arsinoë -> arsinoe) without touching Arabic letters.
  s = s.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
  s = normalizeArabic(s);
  s = s.replace(/['’‘`]/g, ''); // apostrophes join words (Ka'aper -> kaaper)
  s = s.replace(/[^\p{L}\p{N}]+/gu, ' '); // any other punctuation becomes a space
  return s
    .split(/\s+/)
    .filter(Boolean)
    .filter((t) => !STOP_WORDS.has(t))
    .map((t) => ORDINALS[t] ?? SPELLING_FAMILIES[t] ?? t);
}

/** Normalized form stored in artifact_answers.normalized and compared at answer time. */
export function normalizeAnswer(input: string): string {
  return tokens(input).join(' ');
}

const isOrdinal = (t: string) => /^[1-4]$/.test(t);

function withoutOrdinals(normalized: string): { base: string; ordinals: string } {
  const parts = normalized.split(' ').filter(Boolean);
  return {
    base: parts.filter((t) => !isOrdinal(t)).join(' '),
    ordinals: parts.filter(isOrdinal).join(' '),
  };
}

export type MatchResult = 'CORRECT' | 'CLOSE' | 'WRONG';

/**
 * CORRECT if the normalized input equals an accepted answer; CLOSE if it matches
 * once ordinals are removed from both but the ordinals differ or one is missing;
 * WRONG otherwise.
 */
export function matchAnswer(input: string, acceptedNormalized: string[]): MatchResult {
  const n = normalizeAnswer(input);
  if (!n) return 'WRONG';
  if (acceptedNormalized.includes(n)) return 'CORRECT';
  const given = withoutOrdinals(n);
  if (!given.base) return 'WRONG';
  for (const a of acceptedNormalized) {
    const acc = withoutOrdinals(a);
    if (acc.base === given.base && acc.ordinals !== given.ordinals && (acc.ordinals || given.ordinals)) {
      return 'CLOSE';
    }
  }
  return 'WRONG';
}

export const RESULT_MESSAGES: Record<MatchResult, string> = {
  CORRECT: 'Correct!',
  CLOSE: 'Close, which one?',
  WRONG: "That's not it. Look again and try another name.",
};
