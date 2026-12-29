import {
  BIBLE_BOOKS,
  BIBLE_BOOK_BY_ID,
  SBB_ARA_VERSION_NAME,
} from '../data/bibleBooks';
import { BIBLE_THEMATIC_GUIDES } from '../data/bibleAraSample';
import {
  BibleBookMeta,
  BibleCorpusMap,
  BibleCorpusSource,
  BibleHighlightColor,
  BibleSearchResult,
  BibleTestament,
  BibleVerse,
} from '../types/bible';

export const BIBLE_FONT_MIN = 14;
export const BIBLE_FONT_MAX = 28;
export const BIBLE_FONT_DEFAULT = 18;
export const BIBLE_NOTE_MAX_LENGTH = 2000;
export const BIBLE_SNAPSHOT_MAX_LENGTH = 900;
export const BIBLE_REF_MAX_LENGTH = 80;

export const HIGHLIGHT_COLOR_META: Record<
  BibleHighlightColor,
  {
    label: string;
    swatchClass: string;
    verseBgClass: string;
    verseBorderClass: string;
    textAccentClass: string;
  }
> = {
  gold: {
    label: 'Dourado',
    swatchClass: 'bg-[#d9b24c]',
    verseBgClass: 'bg-amber-100/80 dark:bg-[#d9b24c]/18',
    verseBorderClass: 'border-amber-400/75 dark:border-[#d9b24c]/55',
    textAccentClass: 'text-amber-900 dark:text-[#f5dc8e]',
  },
  emerald: {
    label: 'Esmeralda',
    swatchClass: 'bg-[#22c55e] dark:bg-[#34d399]',
    verseBgClass: 'bg-emerald-100/75 dark:bg-[#1e7f46]/25',
    verseBorderClass: 'border-emerald-400/70 dark:border-[#34d399]/50',
    textAccentClass: 'text-emerald-900 dark:text-[#86efac]',
  },
  sky: {
    label: 'Azul',
    swatchClass: 'bg-[#3b82f6] dark:bg-[#60a5fa]',
    verseBgClass: 'bg-sky-100/80 dark:bg-[#2563eb]/20',
    verseBorderClass: 'border-sky-400/70 dark:border-[#60a5fa]/50',
    textAccentClass: 'text-sky-900 dark:text-[#93c5fd]',
  },
  rose: {
    label: 'Rosa',
    swatchClass: 'bg-[#f43f5e] dark:bg-[#fb7185]',
    verseBgClass: 'bg-rose-100/75 dark:bg-[#e11d48]/20',
    verseBorderClass: 'border-rose-400/70 dark:border-[#fb7185]/50',
    textAccentClass: 'text-rose-900 dark:text-[#fda4af]',
  },
  violet: {
    label: 'Violeta',
    swatchClass: 'bg-[#a855f7] dark:bg-[#c084fc]',
    verseBgClass: 'bg-violet-100/75 dark:bg-[#7c3aed]/20',
    verseBorderClass: 'border-violet-400/70 dark:border-[#c084fc]/50',
    textAccentClass: 'text-violet-900 dark:text-[#d8b4fe]',
  },
};

export function sanitizeRemoteVerseText(raw: string): string {
  let text = raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/èmega/gi, 'Ômega')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.startsWith("'") && text.endsWith("'") && text.length > 2) {
    const inner = text.slice(1, -1).trim();
    if (!inner.includes("'")) {
      text = inner;
    }
  }
  text = text.replace(/:\s*'([^']+)'/g, ': $1');
  return text.trim();
}

export function normalizeBibleSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function clampBibleFontSize(size: number): number {
  if (!Number.isFinite(size)) return BIBLE_FONT_DEFAULT;
  return Math.min(BIBLE_FONT_MAX, Math.max(BIBLE_FONT_MIN, Math.round(size)));
}

export function sanitizeBibleNoteContent(raw: string): string {
  return raw.trim().slice(0, BIBLE_NOTE_MAX_LENGTH);
}

export function sanitizeBibleTextSnapshot(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, BIBLE_SNAPSHOT_MAX_LENGTH);
}

export function makeVerseKey(bookId: string, chapter: number, verse: number): string {
  return `${bookId}_${chapter}_${verse}`;
}

export function parseVerseKey(
  key: string
): { bookId: string; chapter: number; verse: number } | null {
  const match = /^([a-z0-9]+)_([0-9]+)_([0-9]+)$/.exec(key);
  if (!match) return null;
  const bookId = match[1];
  const chapter = Number(match[2]);
  const verse = Number(match[3]);
  if (!BIBLE_BOOK_BY_ID[bookId] || !Number.isInteger(chapter) || !Number.isInteger(verse)) {
    return null;
  }
  return { bookId, chapter, verse };
}

export function formatVerseReferenceLabel(
  bookId: string,
  chapter: number,
  verse: number
): string {
  const book = BIBLE_BOOK_BY_ID[bookId];
  const name = book ? book.name : bookId.toUpperCase();
  return `${name} ${chapter}:${verse}`.slice(0, BIBLE_REF_MAX_LENGTH);
}

export function findBookByQuery(rawQuery: string): BibleBookMeta | null {
  const rawTrimmed = rawQuery.trim().replace(/\./g, '').toLowerCase();
  const clean = normalizeBibleSearchText(rawQuery).replace(/\./g, '');
  if (!clean) return null;
  const compact = clean.replace(/\s+/g, '');

  // 1. Exact diacritic-preserving match on name or abbrev (distinguishes "Jó" vs "Jo")
  for (const book of BIBLE_BOOKS) {
    if (
      book.name.toLowerCase() === rawTrimmed ||
      book.abbrev.toLowerCase() === rawTrimmed
    ) {
      return book;
    }
  }

  // 2. Exact match on canonical id or USFM code (e.g. "jo" -> João, "job" -> Jó)
  for (const book of BIBLE_BOOKS) {
    if (book.id === compact || book.usfm.toLowerCase() === compact) {
      return book;
    }
  }

  // 3. Normalized exact match on abbrev, name, or alias
  for (const book of BIBLE_BOOKS) {
    const normName = normalizeBibleSearchText(book.name);
    const normAbbrev = normalizeBibleSearchText(book.abbrev);
    if (
      normAbbrev === compact ||
      normName === clean ||
      normName.replace(/\s+/g, '') === compact ||
      book.aliases.some((alias) => alias === clean || alias.replace(/\s+/g, '') === compact)
    ) {
      return book;
    }
  }

  // Prefix match on name (e.g. "corint", "filip", "salm")
  if (clean.length >= 3) {
    for (const book of BIBLE_BOOKS) {
      const normName = normalizeBibleSearchText(book.name);
      if (normName.startsWith(clean) || normName.replace(/\s+/g, '').startsWith(compact)) {
        return book;
      }
    }
  }

  return null;
}

export interface ParsedBibleReference {
  book: BibleBookMeta;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
}

/**
 * Parses Portuguese Bible references such as:
 * - "Salmos 23"
 * - "Sl 23:1"
 * - "1 Coríntios 13:4-7"
 * - "Rm 8:28-39"
 * - "Ef 5.25"
 * - "Gênesis"
 */
export function parseBibleReference(rawQuery: string): ParsedBibleReference | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;

  const refMatch = /^([1-3]?\s*[A-Za-zÀ-ÿ.]+(?:\s+[A-Za-zÀ-ÿ.]+)?)\s+(\d{1,3})(?:[:.,](\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?$/.exec(
    trimmed
  );

  if (refMatch) {
    const bookPart = refMatch[1];
    const chapter = Number(refMatch[2]);
    const verseStart = refMatch[3] ? Number(refMatch[3]) : undefined;
    const verseEnd = refMatch[4] ? Number(refMatch[4]) : verseStart;

    const book = findBookByQuery(bookPart);
    if (!book) return null;
    if (chapter < 1 || chapter > book.chaptersCount) return null;
    return {
      book,
      chapter,
      verseStart,
      verseEnd: verseEnd && verseStart && verseEnd >= verseStart ? verseEnd : verseStart,
    };
  }

  // Book-only match (e.g. "Salmos", "Romanos", "1Co")
  const bookOnly = findBookByQuery(trimmed);
  if (bookOnly) {
    return {
      book: bookOnly,
      chapter: 1,
    };
  }

  return null;
}

export function formatVerseNumberList(verses: number[]): string {
  const uniqueSorted = Array.from(new Set(verses))
    .filter((v) => Number.isInteger(v) && v > 0)
    .sort((a, b) => a - b);

  if (uniqueSorted.length === 0) return '';

  const ranges: string[] = [];
  let start = uniqueSorted[0];
  let end = uniqueSorted[0];

  for (let i = 1; i < uniqueSorted.length; i++) {
    const current = uniqueSorted[i];
    if (current === end + 1) {
      end = current;
    } else {
      ranges.push(start === end ? `${start}` : `${start}-${end}`);
      start = current;
      end = current;
    }
  }
  ranges.push(start === end ? `${start}` : `${start}-${end}`);

  return ranges.join(', ');
}

export function formatVersesForSharing(
  bookName: string,
  chapter: number,
  verses: BibleVerse[],
  includeGroupSignature = true
): string {
  const sorted = [...verses].sort((a, b) => a.verse - b.verse);
  if (sorted.length === 0) return '';

  const rangeLabel = formatVerseNumberList(sorted.map((v) => v.verse));
  const refHeader = `${bookName} ${chapter}:${rangeLabel} (ARA)`;
  const body =
    sorted.length === 1
      ? `"${sorted[0].text}"`
      : sorted.map((v) => `${v.verse} ${v.text}`).join('\n');

  const lines = [
    `*${refHeader}*`,
    '',
    body,
    '',
    `— Bíblia Sagrada · ${SBB_ARA_VERSION_NAME} (SBB)`,
  ];

  if (includeGroupSignature) {
    lines.push('Compartilhado via GP Aliança com Deus');
  }

  return lines.join('\n');
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export interface SearchBibleOptions {
  testament?: 'all' | BibleTestament;
  bookId?: string;
  limit?: number;
  source?: BibleCorpusSource;
}

export function searchBibleCorpus(
  rawQuery: string,
  corpus: BibleCorpusMap,
  options: SearchBibleOptions = {}
): {
  parsedRef: ParsedBibleReference | null;
  results: BibleSearchResult[];
  totalMatches: number;
} {
  const trimmed = rawQuery.trim();
  const limit = options.limit ?? 80;
  const source: BibleCorpusSource = options.source ?? 'sbb-sample';
  if (!trimmed) {
    return { parsedRef: null, results: [], totalMatches: 0 };
  }

  const parsedRef = parseBibleReference(trimmed);
  const results: BibleSearchResult[] = [];
  const seenKeys = new Set<string>();

  // 1. Direct reference matches first
  if (parsedRef) {
    const chapterVerses = corpus[parsedRef.book.id]?.[parsedRef.chapter] ?? [];
    for (const v of chapterVerses) {
      if (parsedRef.verseStart !== undefined) {
        const end = parsedRef.verseEnd ?? parsedRef.verseStart;
        if (v.verse < parsedRef.verseStart || v.verse > end) continue;
      }
      const key = makeVerseKey(parsedRef.book.id, parsedRef.chapter, v.verse);
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      results.push({
        verseKey: key,
        bookId: parsedRef.book.id,
        bookName: parsedRef.book.name,
        chapter: parsedRef.chapter,
        verse: v.verse,
        referenceLabel: `${parsedRef.book.name} ${parsedRef.chapter}:${v.verse}`,
        text: v.text,
        source,
        matchedBy: 'reference',
      });
    }
  }

  // 2. Thematic keyword matches
  const normQuery = normalizeBibleSearchText(trimmed);
  if (normQuery.length >= 2) {
    for (const guide of BIBLE_THEMATIC_GUIDES) {
      const matchesGuide =
        normalizeBibleSearchText(guide.label).includes(normQuery) ||
        guide.keywords.some((kw) => kw.includes(normQuery) || normQuery.includes(kw));
      if (!matchesGuide) continue;

      for (const ref of guide.refs) {
        const book = BIBLE_BOOK_BY_ID[ref.bookId];
        if (!book) continue;
        if (options.testament && options.testament !== 'all' && book.testament !== options.testament) {
          continue;
        }
        if (options.bookId && options.bookId !== 'all' && book.id !== options.bookId) {
          continue;
        }
        const chapterVerses = corpus[ref.bookId]?.[ref.chapter] ?? [];
        const found = chapterVerses.find((v) => v.verse === ref.verse);
        if (!found) continue;
        const key = makeVerseKey(ref.bookId, ref.chapter, found.verse);
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        results.push({
          verseKey: key,
          bookId: ref.bookId,
          bookName: book.name,
          chapter: ref.chapter,
          verse: found.verse,
          referenceLabel: `${book.name} ${ref.chapter}:${found.verse}`,
          text: found.text,
          source,
          matchedBy: 'theme',
        });
      }
    }
  }

  // 3. Full-text word/phrase search across entire loaded ARA corpus
  const tokens = normQuery.split(' ').filter((t) => t.length >= 2);
  let totalTextMatches = 0;

  if (tokens.length > 0) {
    for (const book of BIBLE_BOOKS) {
      if (options.testament && options.testament !== 'all' && book.testament !== options.testament) {
        continue;
      }
      if (options.bookId && options.bookId !== 'all' && book.id !== options.bookId) {
        continue;
      }
      const bookChapters = corpus[book.id];
      if (!bookChapters) continue;

      const chapterNums = Object.keys(bookChapters)
        .map(Number)
        .sort((a, b) => a - b);

      for (const chNum of chapterNums) {
        const verses = bookChapters[chNum] ?? [];
        for (const v of verses) {
          const normVerse = normalizeBibleSearchText(v.text);
          const allTokensPresent = tokens.every((tok) => normVerse.includes(tok));
          if (!allTokensPresent) continue;

          const key = makeVerseKey(book.id, chNum, v.verse);
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);
          totalTextMatches++;

          if (results.length < limit) {
            results.push({
              verseKey: key,
              bookId: book.id,
              bookName: book.name,
              chapter: chNum,
              verse: v.verse,
              referenceLabel: `${book.name} ${chNum}:${v.verse}`,
              text: v.text,
              source,
              matchedBy: 'text',
            });
          }
        }
      }
    }
  }

  return {
    parsedRef,
    results: results.slice(0, limit),
    totalMatches: Math.max(results.length, totalTextMatches),
  };
}

export interface CorpusStats {
  booksCount: number;
  chaptersCount: number;
  versesCount: number;
  isCompleteBible: boolean;
}

export function countCorpusStats(corpus: BibleCorpusMap): CorpusStats {
  let booksCount = 0;
  let chaptersCount = 0;
  let versesCount = 0;

  for (const book of BIBLE_BOOKS) {
    const chapters = corpus[book.id];
    if (!chapters) continue;
    const chKeys = Object.keys(chapters).filter((k) => (chapters[Number(k)]?.length ?? 0) > 0);
    if (chKeys.length > 0) {
      booksCount++;
      chaptersCount += chKeys.length;
      for (const k of chKeys) {
        versesCount += chapters[Number(k)].length;
      }
    }
  }

  return {
    booksCount,
    chaptersCount,
    versesCount,
    isCompleteBible: booksCount === 66 && chaptersCount >= 1189,
  };
}

/**
 * Validates and normalizes an authorized SBB ARA JSON file imported locally by the user.
 * Supports:
 * - Standard biblias JSON array: [{ abbrev: "gn", name: "Gênesis", chapters: [["No princípio..."]] }]
 * - Wrapped object: { version: "ARA", books: [...] }
 */
export function parseLicensedAraJson(
  raw: unknown
): { ok: true; corpus: BibleCorpusMap; stats: CorpusStats } | { ok: false; error: string } {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { books?: unknown }).books)
      ? ((raw as { books: unknown[] }).books)
      : null;

  if (!list || list.length === 0) {
    return {
      ok: false,
      error:
        'Formato JSON não reconhecido. Envie um arquivo ARA estruturado com livros e capítulos (ex: [{ abbrev, name, chapters: [[versículos]] }]).',
    };
  }

  const corpus: BibleCorpusMap = {};

  for (let idx = 0; idx < list.length; idx++) {
    const entry = list[idx];
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const rawChapters = rec.chapters;
    if (!Array.isArray(rawChapters)) continue;

    // Resolve canonical book by abbrev, name, id, or canonical order index (when 66 books)
    const candidateName = typeof rec.name === 'string' ? rec.name : '';
    const candidateAbbrev = typeof rec.abbrev === 'string' ? rec.abbrev : '';
    const candidateId = typeof rec.id === 'string' ? rec.id : '';

    let matchedBook =
      findBookByQuery(candidateId) ||
      findBookByQuery(candidateAbbrev) ||
      findBookByQuery(candidateName);

    if (!matchedBook && list.length === 66 && BIBLE_BOOKS[idx]) {
      matchedBook = BIBLE_BOOKS[idx];
    }

    if (!matchedBook) continue;

    const bookMap: Record<number, BibleVerse[]> = {};
    for (let chIdx = 0; chIdx < rawChapters.length; chIdx++) {
      const chData = rawChapters[chIdx];
      if (!Array.isArray(chData)) continue;
      const verses: BibleVerse[] = [];
      for (let vIdx = 0; vIdx < chData.length; vIdx++) {
        const rawVerse = chData[vIdx];
        if (typeof rawVerse === 'string' && rawVerse.trim()) {
          verses.push({ verse: vIdx + 1, text: rawVerse.trim() });
        } else if (
          rawVerse &&
          typeof rawVerse === 'object' &&
          typeof (rawVerse as { text?: unknown }).text === 'string'
        ) {
          const vNum =
            typeof (rawVerse as { verse?: unknown }).verse === 'number'
              ? (rawVerse as { verse: number }).verse
              : vIdx + 1;
          const vText = (rawVerse as { text: string }).text.trim();
          if (vText) {
            verses.push({ verse: vNum, text: vText });
          }
        }
      }
      if (verses.length > 0) {
        bookMap[chIdx + 1] = verses;
      }
    }

    if (Object.keys(bookMap).length > 0) {
      corpus[matchedBook.id] = bookMap;
    }
  }

  const stats = countCorpusStats(corpus);
  if (stats.versesCount === 0) {
    return {
      ok: false,
      error: 'Nenhum versículo válido foi encontrado no arquivo JSON enviado.',
    };
  }

  return { ok: true, corpus, stats };
}

/**
 * Filters the 66 canonical Bible books cleanly:
 * - Accent-insensitive matching on name, abbreviation, aliases, and literary group.
 * - When a search query is typed, automatically searches across both AT and NT
 *   so users never hit an empty list just because the other testament tab was active.
 */
export function filterBibleBooks(
  rawQuery: string,
  testament: 'all' | BibleTestament = 'all'
): BibleBookMeta[] {
  const clean = normalizeBibleSearchText(rawQuery);
  const compact = clean.replace(/\s+/g, '');

  if (!clean) {
    if (testament === 'all') return BIBLE_BOOKS;
    return BIBLE_BOOKS.filter((book) => book.testament === testament);
  }

  return BIBLE_BOOKS.filter((book) => {
    const normName = normalizeBibleSearchText(book.name);
    const normAbbrev = normalizeBibleSearchText(book.abbrev);
    const normGroup = normalizeBibleSearchText(book.group);
    return (
      normName.includes(clean) ||
      normName.replace(/\s+/g, '').includes(compact) ||
      normAbbrev.includes(compact) ||
      normGroup.includes(clean) ||
      book.aliases.some(
        (alias) => alias.includes(clean) || alias.replace(/\s+/g, '').includes(compact)
      )
    );
  });
}

export function clampVerseNumber(verse: number, totalVerses: number): number {
  if (!Number.isFinite(verse) || totalVerses <= 0) return 1;
  return Math.min(totalVerses, Math.max(1, Math.round(verse)));
}

export function formatFullBibleSelectionLabel(
  bookName: string,
  chapter: number,
  verse?: number | null
): string {
  if (verse && verse > 0) {
    return `${bookName} ${chapter}:${verse}`;
  }
  return `${bookName} ${chapter}`;
}

