import rawHymnsJson from '../data/cantorCristao.json';
import {
  HymnRawEntry,
  HymnSearchResult,
  HymnStanza,
  HymnalRangeGroup,
  ParsedHymn,
} from '../types/hymnal';

export const TOTAL_CANTOR_CRISTAO_HYMNS = 581;
export const CANTOR_CRISTAO_FOUNDING_YEAR = 1891;
export const CANTOR_CRISTAO_FOUNDER = 'Salomão Luiz Ginsburg';
export const CANTOR_CRISTAO_SUBTITLE =
  'Hinário Tradicional das Igrejas Batistas no Brasil · Publicado em 1891 por Salomão Luiz Ginsburg · 581 Hinos';

export const HYMNAL_FONT_MIN = 14;
export const HYMNAL_FONT_MAX = 28;
export const HYMNAL_FONT_DEFAULT = 18;
export const HYMNAL_NOTE_MAX_LENGTH = 2000;
export const HYMNAL_TITLE_MAX_LENGTH = 120;
export const HYMNAL_EXCERPT_MAX_LENGTH = 240;

export const HYMNAL_RANGE_GROUPS: HymnalRangeGroup[] = [
  { id: 'all', label: 'Todos (1–581)', start: 1, end: 581 },
  { id: '1-100', label: '001–100', start: 1, end: 100 },
  { id: '101-200', label: '101–200', start: 101, end: 200 },
  { id: '201-300', label: '201–300', start: 201, end: 300 },
  { id: '301-400', label: '301–400', start: 301, end: 400 },
  { id: '401-500', label: '401–500', start: 401, end: 500 },
  { id: '501-581', label: '501–581', start: 501, end: 581 },
];

export interface CuratedClassicHymn {
  id: number;
  themeLabel: string;
}

export const CURATED_CANTOR_CRISTAO_CLASSICS: CuratedClassicHymn[] = [
  { id: 1, themeLabel: 'Adoração à Trindade' },
  { id: 15, themeLabel: 'Louvor e Exultação' },
  { id: 112, themeLabel: 'Vitória em Cristo' },
  { id: 154, themeLabel: 'Fé nas Promessas' },
  { id: 168, themeLabel: 'Avivamento e Bênçãos' },
  { id: 323, themeLabel: 'Refúgio e Fortaleza' },
  { id: 328, themeLabel: 'Paz na Tempestade' },
  { id: 329, themeLabel: 'Gratidão' },
  { id: 581, themeLabel: 'Evangelho no Brasil' },
];

export function normalizeHymnSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function clampHymnalFontSize(size: number): number {
  if (!Number.isFinite(size)) return HYMNAL_FONT_DEFAULT;
  return Math.min(HYMNAL_FONT_MAX, Math.max(HYMNAL_FONT_MIN, Math.round(size)));
}

export function clampHymnNumber(num: number): number {
  if (!Number.isFinite(num)) return 1;
  return Math.min(TOTAL_CANTOR_CRISTAO_HYMNS, Math.max(1, Math.round(num)));
}

export function makeHymnKey(hymnNumber: number): string {
  return `hino_${clampHymnNumber(hymnNumber)}`;
}

export function sanitizeHymnNoteContent(raw: string): string {
  return raw.trim().slice(0, HYMNAL_NOTE_MAX_LENGTH);
}

export function sanitizeHymnTitle(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, HYMNAL_TITLE_MAX_LENGTH);
}

export function sanitizeHymnExcerpt(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, HYMNAL_EXCERPT_MAX_LENGTH);
}

/**
 * Parses raw Cantor Cristão lyrics into structured numbered stanzas and chorus blocks.
 * Recognizes `[coro]`, `[Coro]`, `[CORO]`, and standalone `Coro:` markers.
 */
export function parseHymnLyrics(rawLyrics: string): HymnStanza[] {
  const normalized = rawLyrics.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  const blocks = normalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  const stanzas: HymnStanza[] = [];
  let verseCounter = 0;

  for (const block of blocks) {
    const rawLines = block
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (rawLines.length === 0) continue;

    let isChorus = false;
    const cleanedLines: string[] = [];

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      if (i === 0 && /^\[coro\]$/i.test(line)) {
        isChorus = true;
        continue;
      }
      if (i === 0 && /^\[coro\]\s*/i.test(line)) {
        isChorus = true;
        const remainder = line.replace(/^\[coro\]\s*/i, '').trim();
        if (remainder) cleanedLines.push(remainder);
        continue;
      }
      if (i === 0 && /^coro:?\s*$/i.test(line)) {
        isChorus = true;
        continue;
      }
      cleanedLines.push(line);
    }

    if (cleanedLines.length === 0) continue;

    if (isChorus) {
      stanzas.push({
        type: 'chorus',
        lines: cleanedLines,
      });
    } else {
      verseCounter += 1;
      stanzas.push({
        type: 'verse',
        number: verseCounter,
        lines: cleanedLines,
      });
    }
  }

  return stanzas;
}

export function buildParsedHymn(raw: HymnRawEntry): ParsedHymn {
  const stanzas = parseHymnLyrics(raw.lyrics);
  const firstVerse = stanzas.find((s) => s.type === 'verse') ?? stanzas[0];
  const firstLine = firstVerse?.lines[0] ?? '';
  const hasChorus = stanzas.some((s) => s.type === 'chorus');

  return {
    id: raw.id,
    title: sanitizeHymnTitle(raw.title),
    lyrics: raw.lyrics.trim(),
    stanzas,
    firstLine: sanitizeHymnExcerpt(firstLine),
    hasChorus,
  };
}

export const CANTOR_CRISTAO_HYMNS: ParsedHymn[] = (rawHymnsJson as HymnRawEntry[]).map(
  buildParsedHymn
);

export const CANTOR_CRISTAO_BY_ID: Record<number, ParsedHymn> = Object.fromEntries(
  CANTOR_CRISTAO_HYMNS.map((hymn) => [hymn.id, hymn])
);

/**
 * Parses quick numeric hymn queries such as "15", "#323", "hino 581", or "cc 168".
 */
export function parseHymnNumberQuery(rawQuery: string): number | null {
  const clean = rawQuery.trim();
  const match = /^(?:#|hino\s*|cc\s*)?(\d{1,3})$/i.exec(clean);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isInteger(num) || num < 1 || num > TOTAL_CANTOR_CRISTAO_HYMNS) {
    return null;
  }
  return num;
}

function findMatchingLyricSnippet(hymn: ParsedHymn, normQuery: string): string {
  for (const stanza of hymn.stanzas) {
    for (const line of stanza.lines) {
      if (normalizeHymnSearchText(line).includes(normQuery)) {
        return line;
      }
    }
  }
  return hymn.firstLine;
}

/**
 * Searches all 581 hymns by exact hymn number, title, or full lyric text (accent-insensitive).
 */
export function searchHymns(
  hymns: ParsedHymn[],
  rawQuery: string,
  rangeId: string = 'all'
): HymnSearchResult[] {
  const range = HYMNAL_RANGE_GROUPS.find((g) => g.id === rangeId) ?? HYMNAL_RANGE_GROUPS[0];
  const scoped =
    range.id === 'all'
      ? hymns
      : hymns.filter((h) => h.id >= range.start && h.id <= range.end);

  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return scoped.map((hymn) => ({
      hymn,
      matchKind: 'number',
      snippet: hymn.firstLine,
    }));
  }

  const exactNum = parseHymnNumberQuery(trimmed);
  if (exactNum !== null) {
    const exact = hymns.find((h) => h.id === exactNum);
    const partialNumMatches = scoped.filter(
      (h) => h.id !== exactNum && String(h.id).includes(String(exactNum))
    );
    const ordered: HymnSearchResult[] = [];
    if (exact) {
      ordered.push({ hymn: exact, matchKind: 'number', snippet: exact.firstLine });
    }
    for (const h of partialNumMatches) {
      ordered.push({ hymn: h, matchKind: 'number', snippet: h.firstLine });
    }
    return ordered;
  }

  const normQuery = normalizeHymnSearchText(trimmed);
  const titleMatches: HymnSearchResult[] = [];
  const lyricMatches: HymnSearchResult[] = [];

  for (const hymn of scoped) {
    const normTitle = normalizeHymnSearchText(hymn.title);
    if (normTitle.includes(normQuery)) {
      titleMatches.push({
        hymn,
        matchKind: 'title',
        snippet: hymn.firstLine,
      });
      continue;
    }

    const normLyrics = normalizeHymnSearchText(hymn.lyrics);
    if (normLyrics.includes(normQuery)) {
      lyricMatches.push({
        hymn,
        matchKind: 'lyrics',
        snippet: findMatchingLyricSnippet(hymn, normQuery),
      });
    }
  }

  return [...titleMatches, ...lyricMatches];
}

export function formatHymnNumberPadded(id: number): string {
  return String(clampHymnNumber(id)).padStart(3, '0');
}

export function formatHymnForSharing(hymn: ParsedHymn, includeHeader: boolean = true): string {
  const parts: string[] = [];
  if (includeHeader) {
    parts.push(`*Cantor Cristão · Hino ${hymn.id} — ${hymn.title}*`);
    parts.push('');
  }

  for (const stanza of hymn.stanzas) {
    if (stanza.type === 'chorus') {
      parts.push('_Coro:_');
      parts.push(...stanza.lines.map((line) => `_${line}_`));
    } else {
      const prefix = stanza.number ? `${stanza.number}. ` : '';
      parts.push(`${prefix}${stanza.lines[0] ?? ''}`);
      for (let i = 1; i < stanza.lines.length; i++) {
        parts.push(stanza.lines[i]);
      }
    }
    parts.push('');
  }

  parts.push('_Cantor Cristão (1891) · GP Aliança com Deus_');
  return parts.join('\n').trim();
}

export function formatHymnSetlistForWhatsApp(
  hymns: ParsedHymn[],
  groupName: string = 'GP Aliança com Deus'
): string {
  if (hymns.length === 0) return '';
  const lines = [
    `*Louvores Selecionados · Cantor Cristão*`,
    `_${groupName}_`,
    '',
    ...hymns.map((h) => `• *Hino ${h.id}* — ${h.title}`),
  ];
  return lines.join('\n');
}

export function buildHymnWhatsAppUrl(formattedText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(formattedText)}`;
}
