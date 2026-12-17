import { BUILTIN_SONGBOOK_ENTRIES } from '../data/songbookCatalog';
import {
  ChordSegment,
  SongbookCategory,
  SongbookEntry,
  SongbookMoment,
  SongbookStanza,
} from '../types/songbook';

export const SONGBOOK_FONT_MIN = 15;
export const SONGBOOK_FONT_MAX = 30;
export const SONGBOOK_FONT_DEFAULT = 19;
export const SONGBOOK_NOTE_MAX_LENGTH = 2000;
export const SONGBOOK_LYRICS_MAX_LENGTH = 8000;

export const MUSICAL_KEYS = [
  'C',
  'Cm',
  'C#',
  'D',
  'Dm',
  'Eb',
  'E',
  'Em',
  'F',
  'Fm',
  'F#',
  'F#m',
  'G',
  'Gm',
  'Ab',
  'A',
  'Am',
  'Bb',
  'B',
  'Bm',
] as const;

export const SONGBOOK_CATEGORY_META: Record<
  SongbookCategory,
  { label: string; shortLabel: string; description: string }
> = {
  'corinho-tradicional': {
    label: 'Corinhos Evangélicos',
    shortLabel: 'Corinhos',
    description: 'Corinhos evangélicos clássicos com letra completa e cifras interativas para violão',
  },
  'cantico-biblico': {
    label: 'Cânticos Bíblicos',
    shortLabel: 'Bíblicos',
    description: 'Salmos e versículos musicados com cifras e transposição de tom',
  },
  'top-2026': {
    label: 'Mais Tocadas 2026',
    shortLabel: 'Top 2026',
    description: 'Louvores gospel mais tocados no Brasil em 2026 com tom, YouTube, cifra e espaço para letra/cifra do GP',
  },
  'meu-gp': {
    label: 'Meus Corinhos',
    shortLabel: 'Meu GP',
    description: 'Corinhos e louvores personalizados com suporte a cifras adicionados pelo grupo',
  },
};

export const SONGBOOK_MOMENT_LABELS: Record<SongbookMoment, string> = {
  abertura: 'Abertura',
  adoracao: 'Adoração',
  celebracao: 'Celebração',
  comunhao: 'Comunhão',
  consagracao: 'Consagração',
};

const NOTES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const NOTES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const NOTE_TO_INDEX: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

const FLAT_KEYS = new Set([
  'F',
  'Bb',
  'Eb',
  'Ab',
  'Db',
  'Gb',
  'Dm',
  'Gm',
  'Cm',
  'Fm',
  'Bbm',
  'Ebm',
]);

/** Matches standard & extended Brazilian guitar chords (e.g. D, A/C#, Bm7, G7M, Em7(9), D4/7, D7+/9, G6/9/B, C°(b13), A7/#9). */
const CHORD_PATTERN =
  /^([A-G][#b]?)((?:m|maj|min|dim|aug|sus|add|M|º|°|\+|[0-9]|\/[#b]?[0-9]+|\([#b0-9+]+\))*)(?:\/([A-G][#b]?))?$/;

const SECTION_MARKERS = new Set(['[coro]', 'coro:', '[refrao]', 'refrao:', '[ponte]', 'ponte:']);

export function normalizeSongbookSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function clampSongbookFontSize(size: number): number {
  if (!Number.isFinite(size)) return SONGBOOK_FONT_DEFAULT;
  return Math.max(SONGBOOK_FONT_MIN, Math.min(SONGBOOK_FONT_MAX, Math.round(size)));
}

export function sanitizeSongText(value: string, maxLen: number): string {
  return value.replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

export function isChordToken(rawToken: string): boolean {
  const token = rawToken.trim();
  if (!token) return false;
  const lower = normalizeSongbookSearch(token);
  if (lower === 'coro' || lower === 'refrao' || lower === 'ponte' || lower === 'verso' || lower === 'intro') {
    return false;
  }
  return CHORD_PATTERN.test(token);
}

export function shouldPreferFlats(keySignature: string): boolean {
  return FLAT_KEYS.has(keySignature.trim());
}

export function parseKeyRootIndex(keySignature: string): number {
  const match = keySignature.trim().match(/^([A-G][#b]?)/);
  if (!match) return -1;
  return NOTE_TO_INDEX[match[1]] ?? -1;
}

export function getSemitoneDiff(fromKey: string, toKey: string): number {
  const fromIdx = parseKeyRootIndex(fromKey);
  const toIdx = parseKeyRootIndex(toKey);
  if (fromIdx < 0 || toIdx < 0) return 0;
  let diff = (toIdx - fromIdx) % 12;
  if (diff > 6) diff -= 12;
  if (diff < -6) diff += 12;
  return diff;
}

export function transposeNote(note: string, semitones: number, preferFlats: boolean): string {
  const idx = NOTE_TO_INDEX[note];
  if (idx === undefined) return note;
  const shifted = ((idx + semitones) % 12 + 12) % 12;
  return preferFlats ? NOTES_FLAT[shifted] : NOTES_SHARP[shifted];
}

export function transposeKey(keySignature: string, semitones: number): string {
  const trimmed = keySignature.trim();
  if (!trimmed || semitones === 0) return trimmed;
  const match = trimmed.match(/^([A-G][#b]?)(.*)$/);
  if (!match) return trimmed;
  const [, root, suffix] = match;
  const idx = NOTE_TO_INDEX[root];
  if (idx === undefined) return trimmed;
  const shifted = ((idx + semitones) % 12 + 12) % 12;
  const isMinor = suffix.startsWith('m') && !suffix.startsWith('maj');
  // Choose natural sharp/flat spelling for standard Brazilian worship keys
  const flatIndices = isMinor ? new Set([2, 7, 0, 5, 10, 3]) : new Set([5, 10, 3, 8, 1]);
  const nextRoot = flatIndices.has(shifted) ? NOTES_FLAT[shifted] : NOTES_SHARP[shifted];
  return `${nextRoot}${suffix}`;
}

export function transposeChord(
  chord: string,
  semitones: number,
  preferFlats: boolean = false
): string {
  const trimmed = chord.trim();
  if (!trimmed || semitones === 0) return trimmed;
  const match = trimmed.match(CHORD_PATTERN);
  if (!match) return trimmed;
  const [, root, suffix, bass] = match;
  const nextRoot = transposeNote(root, semitones, preferFlats);
  const nextBass = bass ? `/${transposeNote(bass, semitones, preferFlats)}` : '';
  return `${nextRoot}${suffix}${nextBass}`;
}

export function transposeChordPro(
  chordProText: string,
  semitones: number,
  targetKey?: string
): string {
  if (!chordProText || semitones === 0) return chordProText;
  const preferFlats = targetKey ? shouldPreferFlats(targetKey) : false;
  return chordProText.replace(/\[([^\]]+)\]/g, (fullMatch, inner: string) => {
    if (!isChordToken(inner)) return fullMatch;
    return `[${transposeChord(inner, semitones, preferFlats)}]`;
  });
}

export function hasChordProTags(text: string | undefined): boolean {
  if (!text) return false;
  const regex = /\[([^\]]+)\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (isChordToken(match[1])) return true;
  }
  return false;
}

/**
 * Strips inline `[Chord]` tags while keeping `[coro]` / `[ponte]` section headers intact.
 */
export function stripChords(text: string | undefined): string {
  if (!text) return '';
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const output: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      output.push('');
      continue;
    }

    const norm = normalizeSongbookSearch(trimmed);
    if (SECTION_MARKERS.has(norm)) {
      output.push(trimmed);
      continue;
    }

    const hadChords = hasChordProTags(line);
    const cleaned = line
      .replace(/\[([^\]]+)\]/g, (full, inner: string) => (isChordToken(inner) ? '' : full))
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (hadChords && !cleaned) {
      // Skip chord-only instrumental bars in plain lyric mode
      continue;
    }
    output.push(cleaned);
  }

  return output
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Parses a single ChordPro line into ordered `{ chord?, text }` segments.
 */
export function parseChordLine(line: string): ChordSegment[] {
  const segments: ChordSegment[] = [];
  const regex = /\[([^\]]+)\]/g;
  let lastIndex = 0;
  let pendingChord: string | undefined;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    const inner = match[1].trim();
    if (!isChordToken(inner)) {
      continue;
    }

    const textBefore = line.slice(lastIndex, match.index);
    if (textBefore || pendingChord !== undefined) {
      segments.push({
        chord: pendingChord,
        text: textBefore,
      });
    }
    pendingChord = inner;
    lastIndex = match.index + match[0].length;
  }

  const trailingText = line.slice(lastIndex);
  if (trailingText || pendingChord !== undefined) {
    segments.push({
      chord: pendingChord,
      text: trailingText,
    });
  }

  return segments.length > 0 ? segments : [{ text: line }];
}

/**
 * Groups parsed chord segments into word clusters so responsive wrapping NEVER breaks
 * inside a word when a chord sits above a mid-word syllable (e.g. `a[A/C#]qui`).
 */
export function parseChordLineIntoWords(line: string): ChordSegment[][] {
  const segments = parseChordLine(line);
  const words: ChordSegment[][] = [];
  let currentWord: ChordSegment[] = [];

  const flushWord = () => {
    if (currentWord.length > 0) {
      words.push(currentWord);
      currentWord = [];
    }
  };

  for (const seg of segments) {
    if (!seg.text) {
      // Standalone chord (e.g. trailing or instrumental)
      if (seg.chord) {
        currentWord.push({ chord: seg.chord, text: '' });
      }
      continue;
    }

    const parts = seg.text.split(/(\s+)/);
    let chordConsumed = false;

    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        if (!chordConsumed && seg.chord) {
          // Chord landed right on a space before the next word
          flushWord();
          currentWord.push({ chord: seg.chord, text: '' });
          chordConsumed = true;
        } else {
          flushWord();
        }
      } else {
        currentWord.push({
          chord: !chordConsumed ? seg.chord : undefined,
          text: part,
        });
        chordConsumed = true;
      }
    }
  }

  flushWord();
  return words;
}

export function extractUniqueChords(chordProText: string | undefined): string[] {
  if (!chordProText) return [];
  const seen = new Set<string>();
  const ordered: string[] = [];
  const regex = /\[([^\]]+)\]/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(chordProText)) !== null) {
    const chord = match[1].trim();
    if (!isChordToken(chord)) continue;
    if (!seen.has(chord)) {
      seen.add(chord);
      ordered.push(chord);
    }
  }

  return ordered;
}

/**
 * Renders a ChordPro song into readable 2-line chord-over-lyric plain text for WhatsApp / clipboard.
 */
export function formatChordProAsPlainTextWithChords(chordProText: string): string {
  const lines = chordProText.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      out.push('');
      continue;
    }

    const norm = normalizeSongbookSearch(trimmed);
    if (norm === '[coro]' || norm === 'coro:' || norm === '[refrao]' || norm === 'refrao:') {
      out.push('*Coro:*');
      continue;
    }
    if (norm === '[ponte]' || norm === 'ponte:') {
      out.push('*Ponte:*');
      continue;
    }

    if (!hasChordProTags(rawLine)) {
      out.push(trimmed);
      continue;
    }

    const segments = parseChordLine(trimmed);
    let chordRow = '';
    let lyricRow = '';

    for (const seg of segments) {
      if (seg.chord) {
        const targetPos = lyricRow.length;
        if (chordRow.length > targetPos) {
          chordRow += ' ';
        } else {
          chordRow += ' '.repeat(targetPos - chordRow.length);
        }
        chordRow += seg.chord;
      }
      lyricRow += seg.text;
    }

    if (chordRow.trim()) out.push(chordRow.trimEnd());
    if (lyricRow.trim()) out.push(lyricRow.trimEnd());
  }

  return out.join('\n').trim();
}

/**
 * Parses lyrics text (plain OR ChordPro) into structured stanzas.
 * Supports `[coro]` / `[refrão]` and `[ponte]` section markers separated by blank lines.
 */
export function parseSongLyrics(rawLyrics: string | undefined): SongbookStanza[] {
  if (!rawLyrics || !rawLyrics.trim()) return [];

  const blocks = rawLyrics
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean);

  const stanzas: SongbookStanza[] = [];
  let verseNumber = 0;

  for (const block of blocks) {
    const rawLines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (rawLines.length === 0) continue;

    const firstLower = normalizeSongbookSearch(rawLines[0]);
    if (
      firstLower === '[coro]' ||
      firstLower === 'coro:' ||
      firstLower === '[refrao]' ||
      firstLower === 'refrao:'
    ) {
      const chorusLines = rawLines.slice(1);
      if (chorusLines.length > 0) {
        stanzas.push({ type: 'chorus', lines: chorusLines });
      }
      continue;
    }

    if (firstLower === '[ponte]' || firstLower === 'ponte:') {
      const bridgeLines = rawLines.slice(1);
      if (bridgeLines.length > 0) {
        stanzas.push({ type: 'bridge', lines: bridgeLines });
      }
      continue;
    }

    verseNumber += 1;
    stanzas.push({
      type: 'verse',
      number: verseNumber,
      lines: rawLines,
    });
  }

  return stanzas;
}

export function getAllSongbookEntries(customSongs: SongbookEntry[] = []): SongbookEntry[] {
  return [...BUILTIN_SONGBOOK_ENTRIES, ...customSongs];
}

/**
 * Returns the richest available song text (preferring user custom override, then chordsLyrics, then lyrics).
 */
export function getEffectiveSourceText(
  song: SongbookEntry,
  customLyricsMap: Record<string, { lyrics: string }>
): string {
  const override = customLyricsMap[song.id]?.lyrics;
  if (override && override.trim()) return override.trim();
  if (song.chordsLyrics && song.chordsLyrics.trim()) return song.chordsLyrics.trim();
  return song.lyrics?.trim() ?? '';
}

/**
 * Returns clean plain lyrics (with chord tags stripped) for lyric-only view, search, and projection.
 */
export function getEffectiveLyrics(
  song: SongbookEntry,
  customLyricsMap: Record<string, { lyrics: string }>
): string {
  const source = getEffectiveSourceText(song, customLyricsMap);
  if (!source) return '';
  return hasChordProTags(source) ? stripChords(source) : source;
}

export function songHasChords(
  song: SongbookEntry,
  customLyricsMap: Record<string, { lyrics: string }> = {}
): boolean {
  return hasChordProTags(getEffectiveSourceText(song, customLyricsMap));
}

export interface SongbookSearchMatch {
  song: SongbookEntry;
  matchKind: 'title' | 'artist' | 'lyrics' | 'reference' | 'all';
  snippet: string;
}

export function filterAndSearchSongbook(
  entries: SongbookEntry[],
  query: string,
  categoryFilter: 'all' | SongbookCategory,
  momentFilter: 'all' | SongbookMoment = 'all',
  customLyricsMap: Record<string, { lyrics: string }> = {}
): SongbookSearchMatch[] {
  const normalizedQuery = normalizeSongbookSearch(query);

  const filtered = entries.filter((entry) => {
    if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
    if (momentFilter !== 'all' && entry.moment !== momentFilter) return false;
    return true;
  });

  const getFirstLyricLine = (lyrics: string): string =>
    lyrics
      .split('\n')
      .map((l) => l.trim())
      .find(
        (l) =>
          l &&
          !l.startsWith('[') &&
          !/^(intro\.?|tom|solo|final|passagem)\s*:/i.test(l)
      ) || '';

  if (!normalizedQuery) {
    return filtered.map((song) => {
      const effectiveLyrics = getEffectiveLyrics(song, customLyricsMap);
      const firstLine =
        getFirstLyricLine(effectiveLyrics) || song.liturgicalNote || song.artist;
      return {
        song,
        matchKind: 'all',
        snippet: firstLine,
      };
    });
  }

  const results: Array<SongbookSearchMatch & { score: number }> = [];

  for (const song of filtered) {
    const titleNorm = normalizeSongbookSearch(song.title);
    const artistNorm = normalizeSongbookSearch(song.artist);
    const refNorm = normalizeSongbookSearch(song.bibleReference ?? '');
    const keyNorm = normalizeSongbookSearch(song.keySignature);
    const noteNorm = normalizeSongbookSearch(song.liturgicalNote ?? '');
    const effectiveLyrics = getEffectiveLyrics(song, customLyricsMap);
    const lyricsNorm = normalizeSongbookSearch(effectiveLyrics);

    if (titleNorm.includes(normalizedQuery)) {
      results.push({
        song,
        matchKind: 'title',
        snippet:
          song.liturgicalNote ||
          getFirstLyricLine(effectiveLyrics) ||
          song.artist,
        score: titleNorm.startsWith(normalizedQuery) ? 100 : 80,
      });
      continue;
    }

    if (artistNorm.includes(normalizedQuery)) {
      results.push({
        song,
        matchKind: 'artist',
        snippet: `${song.artist}${song.bibleReference ? ` · ${song.bibleReference}` : ''}`,
        score: 70,
      });
      continue;
    }

    if (
      refNorm.includes(normalizedQuery) ||
      keyNorm === normalizedQuery ||
      noteNorm.includes(normalizedQuery)
    ) {
      results.push({
        song,
        matchKind: 'reference',
        snippet: song.bibleReference || song.liturgicalNote || song.artist,
        score: 60,
      });
      continue;
    }

    if (lyricsNorm.includes(normalizedQuery)) {
      const matchingLine =
        effectiveLyrics
          .split('\n')
          .map((l) => l.trim())
          .find((line) => normalizeSongbookSearch(line).includes(normalizedQuery)) ||
        song.artist;
      results.push({
        song,
        matchKind: 'lyrics',
        snippet: matchingLine,
        score: 50,
      });
    }
  }

  results.sort((a, b) => b.score - a.score || a.song.title.localeCompare(b.song.title, 'pt-BR'));
  return results.map(({ song, matchKind, snippet }) => ({ song, matchKind, snippet }));
}

export function buildYouTubeSearchUrl(title: string, artist: string): string {
  const q = encodeURIComponent(`${title} ${artist} louvor oficial`);
  return `https://www.youtube.com/results?search_query=${q}`;
}

export function buildCifraClubSearchUrl(title: string, artist: string): string {
  const q = encodeURIComponent(`${title} ${artist}`);
  return `https://www.cifraclub.com.br/?q=${q}`;
}

export function buildBananaCifrasUrl(song?: Pick<SongbookEntry, 'title' | 'artist' | 'category'>): string {
  if (!song || song.category === 'corinho-tradicional' || song.category === 'cantico-biblico') {
    return 'https://www.bananacifras.com/cifra/c/corinhos-evangelicos';
  }
  const q = encodeURIComponent(`${song.title} ${song.artist}`);
  return `https://www.bananacifras.com/busca?q=${q}`;
}

export function buildLetrasSearchUrl(title: string, artist: string): string {
  const q = encodeURIComponent(`${title} ${artist}`);
  return `https://www.letras.mus.br/?q=${q}`;
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function formatSongForWhatsApp(
  song: SongbookEntry,
  effectiveSourceText: string,
  customKey?: string,
  groupName: string = 'GP Aliança com Deus',
  includeChords: boolean = false
): string {
  const keyLabel = customKey?.trim() || song.keySignature;
  const headerLines = [
    `*${song.title}*`,
    `${song.artist} · Tom: ${keyLabel}`,
  ];
  if (song.bibleReference) {
    headerLines.push(`Referência: ${song.bibleReference}`);
  }

  if (effectiveSourceText.trim()) {
    const hasChords = hasChordProTags(effectiveSourceText);
    if (includeChords && hasChords) {
      const chordsUsed = extractUniqueChords(effectiveSourceText);
      const chordsStrip = chordsUsed.length > 0 ? `Acordes: ${chordsUsed.join(' · ')}\n\n` : '';
      const formattedWithChords = formatChordProAsPlainTextWithChords(effectiveSourceText);
      return `${headerLines.join('\n')}\n\n${chordsStrip}${formattedWithChords}\n\n— Caderno de Corinhos Cifrado · ${groupName}`;
    }

    const plainLyrics = hasChords ? stripChords(effectiveSourceText) : effectiveSourceText;
    const formattedLyrics = plainLyrics
      .replace(/\[coro\]/gi, '*Coro:*')
      .replace(/\[ponte\]/gi, '*Ponte:*')
      .trim();
    return `${headerLines.join('\n')}\n\n${formattedLyrics}\n\n— Caderno de Corinhos · ${groupName}`;
  }

  const lines = [
    ...headerLines,
    song.liturgicalNote ? `\n${song.liturgicalNote}` : '',
    `\nOuvir no YouTube: ${buildYouTubeSearchUrl(song.title, song.artist)}`,
    `Ver cifra: ${buildCifraClubSearchUrl(song.title, song.artist)}`,
    `\n— Caderno de Corinhos · ${groupName}`,
  ].filter(Boolean);

  return lines.join('\n');
}

export function formatSetlistForWhatsApp(
  songs: SongbookEntry[],
  notesMap: Record<string, { customKey?: string }>,
  groupName: string = 'GP Aliança com Deus'
): string {
  if (songs.length === 0) return '';

  const lines = songs.map((song, idx) => {
    const key = notesMap[song.id]?.customKey?.trim() || song.keySignature;
    const tag = SONGBOOK_CATEGORY_META[song.category].shortLabel;
    return `${idx + 1}. *${song.title}* — ${song.artist} (Tom: ${key} · ${tag})`;
  });

  return [
    `*Repertório de Louvor · ${groupName}*`,
    `Caderno de Corinhos Cifrado`,
    '',
    ...lines,
    '',
    '“Cantai ao Senhor um cântico novo, cantai ao Senhor, todas as terras.” (Salmos 96:1)',
  ].join('\n');
}

export function createCustomSongId(title: string, nowMs: number = Date.now()): string {
  const slug = normalizeSongbookSearch(title)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  return `meu_gp_${slug || 'louvor'}_${nowMs}`;
}

export function isValidSongId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{3,80}$/.test(id);
}
