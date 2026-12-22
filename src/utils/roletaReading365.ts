import { BIBLE_BOOKS, BIBLE_BOOK_BY_ID } from '../data/bibleBooks';
import { READING_PLAN_365 } from '../data/readingPlan365';
import { BibleBookMeta } from '../types/bible';
import {
  ParsedReadingChapter,
  Reading365FilterConfig,
  ResolvedReading365Scope,
  RoletaQuestion,
} from '../types/roleta';
import { getDateForReadingDay } from './readingMath';

const PT_MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function normalizeBookToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[.\u00ba\u00aa]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const BOOK_LOOKUP_MAP: Map<string, BibleBookMeta> = (() => {
  const map = new Map<string, BibleBookMeta>();
  const register = (key: string, book: BibleBookMeta) => {
    const clean = normalizeBookToken(key);
    if (clean && !map.has(clean)) map.set(clean, book);
    const compact = clean.replace(/\s+/g, '');
    if (compact && !map.has(compact)) map.set(compact, book);
  };

  for (const book of BIBLE_BOOKS) {
    register(book.id, book);
    register(book.usfm, book);
    register(book.name, book);
    register(book.abbrev, book);
    for (const alias of book.aliases) {
      register(alias, book);
    }
  }

  // Extra common Portuguese spelling variants seen in Reading 365 & Bible Q&A
  const extraAliases: Array<[string, string]> = [
    ['salmo', 'sl'],
    ['cantico dos canticos', 'ct'],
    ['canticos dos canticos', 'ct'],
    ['cantares de salomao', 'ct'],
    ['lamentacoes de jeremias', 'lm'],
    ['eclesiastico', 'ec'],
    ['1a samuel', '1sm'],
    ['2a samuel', '2sm'],
    ['1o samuel', '1sm'],
    ['2o samuel', '2sm'],
    ['1a reis', '1rs'],
    ['2a reis', '2rs'],
    ['1a cronicas', '1cr'],
    ['2a cronicas', '2cr'],
    ['1a corintios', '1co'],
    ['2a corintios', '2co'],
    ['1a tessalonicenses', '1ts'],
    ['2a tessalonicenses', '2ts'],
    ['1a timoteo', '1tm'],
    ['2a timoteo', '2tm'],
    ['1a pedro', '1pe'],
    ['2a pedro', '2pe'],
    ['1a joao', '1jo'],
    ['2a joao', '2jo'],
    ['3a joao', '3jo'],
    ['filip', 'fp'],
    ['coloss', 'cl'],
    ['filemon', 'fm'],
    ['atos dos apostolos', 'at'],
  ];

  for (const [alias, id] of extraAliases) {
    const book = BIBLE_BOOK_BY_ID[id];
    if (book) register(alias, book);
  }

  return map;
})();

export function findBibleBook(rawName: string): BibleBookMeta | null {
  if (!rawName) return null;
  const clean = normalizeBookToken(rawName);
  if (!clean) return null;
  return (
    BOOK_LOOKUP_MAP.get(clean) ??
    BOOK_LOOKUP_MAP.get(clean.replace(/\s+/g, '')) ??
    null
  );
}

/**
 * Extracts all chapter numbers from a spec string like "1-4", "1,2", "15 a 18:11", "119:1-88", "3:16".
 * For single-chapter books where spec is empty or only verse numbers, returns [1].
 */
function parseChapterList(spec: string, book: BibleBookMeta): number[] {
  const cleaned = spec.trim();
  if (!cleaned) {
    return book.chaptersCount === 1 ? [1] : Array.from({ length: book.chaptersCount }, (_, i) => i + 1);
  }
  if (book.chaptersCount === 1) {
    return [1];
  }

  const chapters = new Set<number>();
  // Split by comma for sequences like "1,2", "20-22,25", "119:1-88, 120"
  const parts = cleaned.split(',');
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;

    // Handle "15 a 18:11" or "12-14" or "1:1-3:15" or "40-42"
    const rangeMatch = /^(\d+)(?::\d+)?\s*(?:-|–|—|\ba\b)\s*(\d+)(?::\d+)?$/i.exec(part);
    if (rangeMatch) {
      const start = Math.max(1, Math.min(book.chaptersCount, Number(rangeMatch[1])));
      const end = Math.max(1, Math.min(book.chaptersCount, Number(rangeMatch[2])));
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      for (let ch = lo; ch <= hi; ch++) {
        chapters.add(ch);
      }
      continue;
    }

    // Handle single chapter with optional verse(s): "91", "119:1-88", "2:24"
    const singleMatch = /^(\d+)(?::\d+(?:\s*-\s*\d+)?)?$/.exec(part);
    if (singleMatch) {
      const ch = Number(singleMatch[1]);
      if (ch >= 1 && ch <= book.chaptersCount) {
        chapters.add(ch);
      }
    }
  }

  if (chapters.size === 0 && book.chaptersCount === 1) {
    chapters.add(1);
  }

  return Array.from(chapters).sort((a, b) => a - b);
}

/**
 * Splits a Reading 365 daily passage (e.g. "Levítico 20-22, Salmo 95" or "Salmo 91; Números 12-14" or "Atos 15 a 18:11")
 * into discrete (bookId, chapter) items.
 */
export function parseReadingPassage(passage: string): ParsedReadingChapter[] {
  const results: ParsedReadingChapter[] = [];
  const seen = new Set<string>();

  // First split by ';' which always separates distinct book segments
  const semiSegments = passage
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);

  // Within each semiSegment, also split on ", <BookName>" where a comma introduces a new book name
  const bookSegments: string[] = [];
  for (const seg of semiSegments) {
    // Split at commas followed by a letter or a numbered book prefix like "1 ", "2 ", "3 ", "1S", "2R", "1C"
    const subParts = seg.split(/,\s*(?=(?:[1-3]\s*)?[A-Za-zÀ-ÖØ-öø-ÿ]{2,})/);
    for (const sp of subParts) {
      const trimmed = sp.trim();
      if (trimmed) bookSegments.push(trimmed);
    }
  }

  for (const segment of bookSegments) {
    // Match optional numbered book prefix + book name, then optional chapter spec
    // Examples: "Gênesis 1,2", "1Samuel 1-3", "2 Crônicas 36", "Obadias", "Atos 15 a 18:11", "Salmos 119:1-88", "2 João"
    const match = /^((?:[1-3]\s*)?[A-Za-zÀ-ÖØ-öø-ÿ]+(?:\s+(?:de|dos|das)\s+[A-Za-zÀ-ÖØ-öø-ÿ]+)?)\s*(.*)$/.exec(
      segment
    );
    if (!match) continue;

    const rawBook = match[1].trim();
    const spec = match[2].trim();
    const book = findBibleBook(rawBook);
    if (!book) continue;

    const chapters = parseChapterList(spec, book);
    for (const ch of chapters) {
      const key = `${book.id}:${ch}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push({
          bookId: book.id,
          bookName: book.name,
          chapter: ch,
          key,
        });
      }
    }
  }

  return results;
}

export function getReadingPlanDaysForChapter(bookId: string, chapter: number): number[] {
  const targetKey = `${bookId}:${chapter}`;
  const days: number[] = [];
  for (const entry of READING_PLAN_365) {
    const parsed = parseReadingPassage(entry.passage);
    if (parsed.some((c) => c.key === targetKey)) {
      days.push(entry.day);
    }
  }
  return days;
}

export function createDefaultReading365Config(startDateIso: string, todayIso?: string): Reading365FilterConfig {
  const startYear = Number(startDateIso.slice(0, 4)) || 2027;
  const todayMonth = todayIso && todayIso.startsWith(`${startYear}-`)
    ? Number(todayIso.slice(5, 7))
    : 1;

  return {
    scopeType: 'month',
    strategy: 'mensal',
    mixMode: 'exclusive_reading',
    readingPercentage: 70,
    year: startYear,
    month: todayMonth >= 1 && todayMonth <= 12 ? todayMonth : 1,
    week: 1,
    day: 1,
    startDateIso: `${startYear}-01-01`,
    endDateIso: `${startYear}-01-30`,
    bookId: 'gn',
    chapter: 1,
  };
}

/**
 * Resolves a Reading 365 filter configuration into exact plan days, date labels, and allowed Bible chapters.
 * Never mutates readingProgress — purely read-only over READING_PLAN_365.
 */
export function resolveReading365Scope(
  config: Reading365FilterConfig,
  planStartDateIso: string
): ResolvedReading365Scope {
  const effectiveStartIso =
    config.year && /^\d{4}-\d{2}-\d{2}$/.test(planStartDateIso)
      ? `${config.year}-${planStartDateIso.slice(5)}`
      : `${config.year || 2027}-01-01`;

  const mappedPlan = READING_PLAN_365.map((entry) => {
    const mapped = getDateForReadingDay(effectiveStartIso, entry.day);
    return {
      day: entry.day,
      passage: entry.passage,
      dateIso: mapped.iso,
      shortDate: mapped.shortLabel,
      year: mapped.year,
      month: mapped.month,
      chapters: parseReadingPassage(entry.passage),
    };
  });

  let selectedEntries = mappedPlan;
  let label = `Leitura Bíblica 365 · Ano ${config.year}`;

  if (config.strategy === 'acumulativa' && config.scopeType !== 'book' && config.scopeType !== 'chapter') {
    let cutoffDay = 30;
    if (config.scopeType === 'day' && config.day) {
      cutoffDay = Math.max(1, Math.min(365, config.day));
    } else if (config.scopeType === 'week' && config.week) {
      cutoffDay = Math.max(1, Math.min(365, config.week * 7));
    } else if (config.scopeType === 'month' && config.month) {
      const monthEntries = mappedPlan.filter((e) => e.month === config.month);
      cutoffDay = monthEntries.length > 0 ? monthEntries[monthEntries.length - 1].day : 30;
    } else if (config.scopeType === 'range' && config.endDateIso) {
      const upTo = mappedPlan.filter((e) => e.dateIso <= config.endDateIso!);
      cutoffDay = upTo.length > 0 ? upTo[upTo.length - 1].day : 30;
    } else if (config.scopeType === 'year') {
      cutoffDay = 365;
    }
    selectedEntries = mappedPlan.filter((e) => e.day <= cutoffDay);
    label = `Revisão Acumulativa · Dias 1 a ${cutoffDay} (${config.year})`;
  } else {
    switch (config.scopeType) {
      case 'day': {
        const targetDay = Math.max(1, Math.min(365, config.day ?? 1));
        selectedEntries = mappedPlan.filter((e) => e.day === targetDay);
        const item = selectedEntries[0];
        label = item
          ? `Leitura do Dia ${item.day} (${item.shortDate}/${item.year}) · ${item.passage}`
          : `Dia ${targetDay}`;
        break;
      }
      case 'week': {
        const targetWeek = Math.max(1, Math.min(53, config.week ?? 1));
        const dayStart = (targetWeek - 1) * 7 + 1;
        const dayEnd = Math.min(365, targetWeek * 7);
        selectedEntries = mappedPlan.filter((e) => e.day >= dayStart && e.day <= dayEnd);
        label = `Semana ${targetWeek} (${config.year}) · Dias ${dayStart} a ${dayEnd}`;
        break;
      }
      case 'month': {
        const targetMonth = Math.max(1, Math.min(12, config.month ?? 1));
        selectedEntries = mappedPlan.filter((e) => e.month === targetMonth);
        label = `${PT_MONTH_NAMES[targetMonth - 1]} de ${config.year}`;
        break;
      }
      case 'range': {
        const start = config.startDateIso || effectiveStartIso;
        const end = config.endDateIso || start;
        const lo = start <= end ? start : end;
        const hi = start <= end ? end : start;
        selectedEntries = mappedPlan.filter((e) => e.dateIso >= lo && e.dateIso <= hi);
        label = `Período ${lo.split('-').reverse().join('/')} a ${hi.split('-').reverse().join('/')}`;
        break;
      }
      case 'book': {
        const book = config.bookId ? BIBLE_BOOK_BY_ID[config.bookId] : BIBLE_BOOK_BY_ID.gn;
        selectedEntries = mappedPlan.filter((e) => e.chapters.some((c) => c.bookId === book.id));
        label = `Livro de ${book.name} · Leitura 365`;
        break;
      }
      case 'chapter': {
        const book = config.bookId ? BIBLE_BOOK_BY_ID[config.bookId] : BIBLE_BOOK_BY_ID.gn;
        const chapter = Math.max(1, Math.min(book.chaptersCount, config.chapter ?? 1));
        const targetKey = `${book.id}:${chapter}`;
        selectedEntries = mappedPlan.filter((e) => e.chapters.some((c) => c.key === targetKey));
        label = `${book.name} ${chapter} · Leitura 365`;
        break;
      }
      case 'year':
      default: {
        selectedEntries = mappedPlan;
        label = `Leitura Bíblica 365 · Ano completo (${config.year})`;
        break;
      }
    }
  }

  const chapterMap = new Map<string, ParsedReadingChapter>();
  const bookIds = new Set<string>();

  if (config.scopeType === 'book' && config.bookId && BIBLE_BOOK_BY_ID[config.bookId]) {
    const book = BIBLE_BOOK_BY_ID[config.bookId];
    bookIds.add(book.id);
    for (let ch = 1; ch <= book.chaptersCount; ch++) {
      const key = `${book.id}:${ch}`;
      chapterMap.set(key, { bookId: book.id, bookName: book.name, chapter: ch, key });
    }
  } else if (config.scopeType === 'chapter' && config.bookId && BIBLE_BOOK_BY_ID[config.bookId]) {
    const book = BIBLE_BOOK_BY_ID[config.bookId];
    const ch = Math.max(1, Math.min(book.chaptersCount, config.chapter ?? 1));
    const key = `${book.id}:${ch}`;
    bookIds.add(book.id);
    chapterMap.set(key, { bookId: book.id, bookName: book.name, chapter: ch, key });
  } else {
    for (const entry of selectedEntries) {
      for (const ch of entry.chapters) {
        chapterMap.set(ch.key, ch);
        bookIds.add(ch.bookId);
      }
    }
  }

  const first = selectedEntries[0];
  const last = selectedEntries[selectedEntries.length - 1];
  const dateRangeLabel =
    first && last
      ? first.day === last.day
        ? `${first.shortDate}/${first.year} (Dia ${first.day})`
        : `${first.shortDate}/${first.year} a ${last.shortDate}/${last.year} (${selectedEntries.length} dias)`
      : 'Sem dias no recorte';

  return {
    label,
    dateRangeLabel,
    dayNumbers: selectedEntries.map((e) => e.day),
    passages: selectedEntries.map((e) => ({
      day: e.day,
      dateIso: e.dateIso,
      shortDate: e.shortDate,
      passage: e.passage,
    })),
    allowedChapters: Array.from(chapterMap.values()),
    allowedChapterKeys: new Set(chapterMap.keys()),
    allowedBookIds: bookIds,
  };
}

/**
 * Summarizes allowed chapters cleanly by book, e.g. ["Gênesis 1–50", "Jó 1–42", "Êxodo 1–10"].
 */
export function summarizeScopeBooks(scope: ResolvedReading365Scope): string[] {
  const byBook = new Map<string, { name: string; chapters: number[]; order: number }>();
  for (const item of scope.allowedChapters) {
    const meta = BIBLE_BOOK_BY_ID[item.bookId];
    const existing = byBook.get(item.bookId);
    if (existing) {
      existing.chapters.push(item.chapter);
    } else {
      byBook.set(item.bookId, {
        name: item.bookName,
        chapters: [item.chapter],
        order: meta?.order ?? 99,
      });
    }
  }

  const summaries: string[] = [];
  const sortedBooks = Array.from(byBook.values()).sort((a, b) => a.order - b.order);
  for (const entry of sortedBooks) {
    const sortedCh = Array.from(new Set(entry.chapters)).sort((a, b) => a - b);
    const ranges: string[] = [];
    let start = sortedCh[0];
    let prev = sortedCh[0];
    for (let i = 1; i < sortedCh.length; i++) {
      if (sortedCh[i] === prev + 1) {
        prev = sortedCh[i];
      } else {
        ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
        start = sortedCh[i];
        prev = sortedCh[i];
      }
    }
    if (start !== undefined) {
      ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
    }
    summaries.push(`${entry.name} ${ranges.join(', ')}`);
  }

  return summaries;
}

export function isQuestionInReadingScope(
  question: RoletaQuestion,
  scope: ResolvedReading365Scope
): boolean {
  const key = `${question.bibleRef.bookId}:${question.bibleRef.chapter}`;
  return scope.allowedChapterKeys.has(key);
}

/**
 * Filters question bank according to Mode A (Leitura 365) rules:
 * - 'exclusive_reading' / 'cumulative': STRICTLY returns only questions whose book:chapter is inside scope.
 * - 'mixed': returns a balanced pool combining reading questions and general questions at the configured ratio.
 */
export function filterQuestionsByReading365(
  questions: RoletaQuestion[],
  scope: ResolvedReading365Scope,
  config: Reading365FilterConfig,
  desiredCount?: number
): {
  readingMatches: RoletaQuestion[];
  generalMatches: RoletaQuestion[];
  combinedPool: RoletaQuestion[];
} {
  const activeApproved = questions.filter(
    (q) => !q.archived && q.approvalStatus === 'approved'
  );
  const readingMatches = activeApproved.filter((q) => isQuestionInReadingScope(q, scope));
  const generalMatches = activeApproved.filter((q) => !isQuestionInReadingScope(q, scope));

  if (config.mixMode === 'exclusive_reading' || config.mixMode === 'cumulative') {
    return {
      readingMatches,
      generalMatches: [],
      combinedPool: readingMatches,
    };
  }

  // Mixed mode: proportion based on readingPercentage
  const pct = Math.max(10, Math.min(90, config.readingPercentage || 70)) / 100;
  const totalTarget = desiredCount ?? Math.max(10, readingMatches.length + Math.round(readingMatches.length * ((1 - pct) / pct)));
  const readingTarget = Math.min(readingMatches.length, Math.max(1, Math.round(totalTarget * pct)));
  const generalTarget = Math.min(generalMatches.length, Math.max(0, totalTarget - readingTarget));

  const combinedPool: RoletaQuestion[] = [
    ...readingMatches.slice(0, readingTarget),
    ...generalMatches.slice(0, generalTarget),
  ];

  // If desiredCount is larger than sliced counts, append remaining reading first then general
  if (desiredCount && combinedPool.length < desiredCount) {
    const used = new Set(combinedPool.map((q) => q.id));
    for (const q of [...readingMatches, ...generalMatches]) {
      if (combinedPool.length >= desiredCount) break;
      if (!used.has(q.id)) {
        combinedPool.push(q);
        used.add(q.id);
      }
    }
  }

  return {
    readingMatches,
    generalMatches,
    combinedPool,
  };
}
