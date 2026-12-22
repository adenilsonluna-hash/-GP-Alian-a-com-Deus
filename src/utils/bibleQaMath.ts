import { BIBLE_BOOKS } from '../data/bibleBooks';
import {
  BibleQaBibleTarget,
  BibleQaFilterState,
  BibleQaHighlightColor,
  BibleQaItem,
  BibleQaShareMode,
  BibleQaUserData,
} from '../types/bibleQa';

export const BIBLE_QA_HIGHLIGHT_SWATCHES: Array<{
  color: BibleQaHighlightColor;
  label: string;
  dotClass: string;
  cardClass: string;
}> = [
  {
    color: 'gold',
    label: 'Ouro (Destaque)',
    dotClass: 'bg-[#d9b24c]',
    cardClass:
      'bg-[#d9b24c]/12 ring-1 ring-[#d9b24c]/40 dark:bg-[#d9b24c]/15 dark:ring-[#d9b24c]/45',
  },
  {
    color: 'emerald',
    label: 'Verde (Estudo)',
    dotClass: 'bg-emerald-500',
    cardClass:
      'bg-emerald-500/10 ring-1 ring-emerald-600/35 dark:bg-emerald-500/15 dark:ring-emerald-400/40',
  },
  {
    color: 'sky',
    label: 'Azul (Doutrina)',
    dotClass: 'bg-sky-500',
    cardClass:
      'bg-sky-500/10 ring-1 ring-sky-600/35 dark:bg-sky-500/15 dark:ring-sky-400/40',
  },
  {
    color: 'rose',
    label: 'Rosa (Casais)',
    dotClass: 'bg-rose-500',
    cardClass:
      'bg-rose-500/10 ring-1 ring-rose-600/35 dark:bg-rose-500/15 dark:ring-rose-400/40',
  },
  {
    color: 'violet',
    label: 'Violeta (Dinâmica)',
    dotClass: 'bg-violet-500',
    cardClass:
      'bg-violet-500/10 ring-1 ring-violet-600/35 dark:bg-violet-500/15 dark:ring-violet-400/40',
  },
];

export const BIBLE_QA_MIN_FONT = 14;
export const BIBLE_QA_MAX_FONT = 28;
export const BIBLE_QA_DEFAULT_FONT = 17;

export function makeQaKey(questionNumber: number): string {
  return `q_${Math.max(1, Math.min(1001, Math.round(questionNumber)))}`;
}

export function clampBibleQaFontSize(size: number): number {
  if (!Number.isFinite(size)) return BIBLE_QA_DEFAULT_FONT;
  return Math.max(BIBLE_QA_MIN_FONT, Math.min(BIBLE_QA_MAX_FONT, Math.round(size)));
}

export function sanitizeBibleQaNoteContent(value: string): string {
  return value.replace(/\r\n/g, '\n').trim().slice(0, 2000);
}

export function sanitizeBibleQaThemeTag(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 60);
}

export function sanitizeBibleQaSnapshot(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 280);
}

export function normalizeQaSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function createDefaultBibleQaFilter(): BibleQaFilterState {
  return {
    query: '',
    sectionId: 'all',
    book: '',
    character: '',
    theme: '',
    personalScope: 'all',
  };
}

export function hasActiveBibleQaFilters(filter: BibleQaFilterState): boolean {
  return Boolean(
    filter.query.trim() ||
      filter.sectionId !== 'all' ||
      filter.book ||
      filter.character ||
      filter.theme ||
      filter.personalScope !== 'all'
  );
}

export function searchAndFilterBibleQa(
  items: BibleQaItem[],
  filter: BibleQaFilterState,
  userData?: BibleQaUserData
): BibleQaItem[] {
  const rawQuery = filter.query.trim();
  const numericOnly = rawQuery.match(/^#?(\d{1,4})$/);
  const exactNumberQuery = numericOnly ? Number(numericOnly[1]) : null;
  const normQuery = normalizeQaSearchText(rawQuery);
  const queryTokens = normQuery ? normQuery.split(' ').filter(Boolean) : [];

  const matched: BibleQaItem[] = [];

  for (const item of items) {
    if (filter.sectionId !== 'all' && item.sectionId !== filter.sectionId) {
      continue;
    }
    if (filter.book && !item.books.includes(filter.book)) {
      continue;
    }
    if (filter.character && !item.characters.includes(filter.character)) {
      continue;
    }
    if (filter.theme && !item.themes.includes(filter.theme)) {
      continue;
    }

    if (filter.personalScope !== 'all' && userData) {
      const key = makeQaKey(item.number);
      if (filter.personalScope === 'favorites' && !userData.favorites[key]) continue;
      if (filter.personalScope === 'highlighted' && !userData.highlights[key]) continue;
      if (filter.personalScope === 'noted' && !userData.notes[key]) continue;
    }

    if (exactNumberQuery !== null) {
      const numberStr = String(item.number);
      const haystack = normalizeQaSearchText(
        `${item.question} ${item.answer} ${item.bibleReferences.join(' ')}`
      );
      if (item.number === exactNumberQuery || numberStr.includes(String(exactNumberQuery)) || haystack.includes(String(exactNumberQuery))) {
        matched.push(item);
      }
      continue;
    }

    if (queryTokens.length > 0) {
      const haystack = normalizeQaSearchText(
        `#${item.number} ${item.number} ${item.question} ${item.answer} ${item.bibleReferences.join(' ')} ${item.books.join(' ')} ${item.characters.join(' ')} ${item.themes.join(' ')}`
      );
      const allPresent = queryTokens.every((token) => haystack.includes(token));
      if (!allPresent) continue;
    }

    matched.push(item);
  }

  // If user searched a pure number (e.g. "701"), bubble exact match to top
  if (exactNumberQuery !== null) {
    matched.sort((a, b) => {
      if (a.number === exactNumberQuery) return -1;
      if (b.number === exactNumberQuery) return 1;
      return a.number - b.number;
    });
  }

  return matched;
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

export function splitQaHighlightSegments(text: string, query: string): HighlightSegment[] {
  const cleanQuery = query.trim().replace(/^#/, '');
  if (!cleanQuery || cleanQuery.length < 2) {
    return [{ text, highlighted: false }];
  }

  const tokens = cleanQuery
    .split(/\s+/)
    .map((t) => normalizeQaSearchText(t))
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) {
    return [{ text, highlighted: false }];
  }

  // Build accent-insensitive character map from original string indices
  const normChars: string[] = [];
  const origIndices: number[] = [];

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const norm = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    for (let j = 0; j < norm.length; j++) {
      normChars.push(norm[j]);
      origIndices.push(i);
    }
  }

  const normText = normChars.join('');
  const marks = new Array<boolean>(text.length).fill(false);

  for (const token of tokens) {
    let startIdx = 0;
    while (startIdx < normText.length) {
      const found = normText.indexOf(token, startIdx);
      if (found === -1) break;
      const endNorm = found + token.length - 1;
      const origStart = origIndices[found];
      const origEnd = origIndices[endNorm];
      for (let k = origStart; k <= origEnd; k++) {
        marks[k] = true;
      }
      startIdx = found + token.length;
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const flag = marks[cursor];
    let end = cursor + 1;
    while (end < text.length && marks[end] === flag) {
      end++;
    }
    segments.push({ text: text.slice(cursor, end), highlighted: flag });
    cursor = end;
  }

  return segments;
}

export function pickRandomBibleQaItem(
  items: BibleQaItem[],
  excludeNumber?: number,
  randomFn: () => number = Math.random
): BibleQaItem | null {
  if (items.length === 0) return null;
  if (items.length === 1) return items[0];
  const pool =
    excludeNumber !== undefined
      ? items.filter((it) => it.number !== excludeNumber)
      : items;
  const effectivePool = pool.length > 0 ? pool : items;
  const idx = Math.floor(randomFn() * effectivePool.length);
  return effectivePool[Math.max(0, Math.min(effectivePool.length - 1, idx))];
}

export function calculateQaReadingProgress(
  readQuestionNumbers: number[],
  totalItems: number
): { readCount: number; totalCount: number; percent: number } {
  const safeTotal = Math.max(1, totalItems);
  const uniqueRead = new Set(readQuestionNumbers.filter((n) => Number.isInteger(n) && n >= 1));
  const readCount = Math.min(safeTotal, uniqueRead.size);
  const percent = Math.min(100, Math.round((readCount / safeTotal) * 100));
  return { readCount, totalCount: safeTotal, percent };
}

export interface QaFacetOption {
  value: string;
  count: number;
}

export function extractUniqueQaFacets(items: BibleQaItem[]): {
  books: QaFacetOption[];
  characters: QaFacetOption[];
  themes: QaFacetOption[];
} {
  const bookCounts = new Map<string, number>();
  const charCounts = new Map<string, number>();
  const themeCounts = new Map<string, number>();

  for (const item of items) {
    for (const b of item.books) {
      bookCounts.set(b, (bookCounts.get(b) ?? 0) + 1);
    }
    for (const c of item.characters) {
      charCounts.set(c, (charCounts.get(c) ?? 0) + 1);
    }
    for (const t of item.themes) {
      themeCounts.set(t, (themeCounts.get(t) ?? 0) + 1);
    }
  }

  // Sort books by canonical Bible order
  const bookOrder = new Map<string, number>(
    BIBLE_BOOKS.map((b) => [b.name, b.order])
  );
  const books = Array.from(bookCounts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => (bookOrder.get(a.value) ?? 999) - (bookOrder.get(b.value) ?? 999));

  const characters = Array.from(charCounts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'pt-BR'));

  const themes = Array.from(themeCounts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'pt-BR'));

  return { books, characters, themes };
}

export function parseBibleReferenceToTarget(refText: string): BibleQaBibleTarget | null {
  const clean = refText.trim();
  if (!clean) return null;

  const match = clean.match(
    /^((?:[1-3]\s+)?[A-Za-zÀ-ÿ]+(?:\s+de\s+Salomão)?)\s+(\d{1,3})(?:[.:,](\d{1,3}))?/i
  );
  if (!match) return null;

  const rawBook = normalizeQaSearchText(match[1]);
  const rawChapter = Number(match[2]);
  const rawVerse = match[3] ? Number(match[3]) : undefined;

  const bookMeta = BIBLE_BOOKS.find((b) => {
    const normName = normalizeQaSearchText(b.name);
    if (normName === rawBook) return true;
    if (rawBook === 'cantares de salomao' && b.id === 'ct') return true;
    return b.aliases.some((alias) => normalizeQaSearchText(alias) === rawBook);
  });

  if (!bookMeta) return null;

  const chapter = Math.max(1, Math.min(bookMeta.chaptersCount, rawChapter));
  return {
    bookId: bookMeta.id,
    bookName: bookMeta.name,
    chapter,
    verse: rawVerse && Number.isFinite(rawVerse) ? rawVerse : undefined,
  };
}

export function formatBibleQaShareText(
  item: BibleQaItem,
  mode: BibleQaShareMode,
  groupName = 'GP Aliança com Deus'
): string {
  const header = `📖 1001 Perguntas e Respostas da Bíblia · Questão #${item.number}`;
  if (mode === 'question-only') {
    const lines = [
      header,
      '',
      `❓ *Desafio Bíblico:*`,
      item.question,
      '',
      `💬 Responda aqui no grupo!`,
      `— ${groupName} · Venâncio Josiel dos Santos`,
    ];
    return lines.join('\n');
  }

  const lines = [
    header,
    '',
    `❓ *Pergunta #${item.number}:*`,
    item.question,
    '',
    `✅ *Resposta:*`,
    item.answer,
    '',
    `— 1001 Perguntas e Respostas da Bíblia (Venâncio Josiel dos Santos) · ${groupName}`,
  ];
  return lines.join('\n');
}

export function buildBibleQaWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
