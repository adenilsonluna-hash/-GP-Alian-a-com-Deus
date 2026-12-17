export type SongbookCategory =
  | 'corinho-tradicional'
  | 'cantico-biblico'
  | 'top-2026'
  | 'meu-gp';

export type SongbookMoment =
  | 'abertura'
  | 'adoracao'
  | 'celebracao'
  | 'comunhao'
  | 'consagracao';

export interface SongbookStanza {
  type: 'verse' | 'chorus' | 'bridge';
  number?: number;
  lines: string[];
}

export interface ChordSegment {
  chord?: string;
  text: string;
}

export interface SongbookEntry {
  id: string;
  title: string;
  /** Artist, band, or congregational origin (e.g. "Corinho Evangélico", "Julliany Souza") */
  artist: string;
  category: SongbookCategory;
  moment: SongbookMoment;
  /** Suggested musical key (e.g. "G", "D", "Em") */
  keySignature: string;
  /** Optional rhythm/tempo guide (e.g. "Adoração · 70 BPM", "Alegre · Violão") */
  rhythmLabel?: string;
  /** Optional 2026 Top Brasil ranking position (1..16) */
  rank2026?: number;
  /** Biblical reference or devotional inspiration */
  bibleReference?: string;
  /** Short liturgical guidance for GP meetings */
  liturgicalNote?: string;
  /** Full congregational lyrics (plain text with optional [coro] or [ponte] markers) */
  lyrics?: string;
  /** Full ChordPro lyrics with inline guitar chords (e.g. "[D]Deus está a[A/C#]qui") */
  chordsLyrics?: string;
  /** True for copyrighted 2026 commercial hits (uses official links + user-saved GP lyric sheet) */
  isCommercial2026?: boolean;
  /** True for user-created songs */
  isCustom?: boolean;
  createdAt?: string;
}

export interface SongbookFavorite {
  songId: string;
  title: string;
  artist: string;
  category: SongbookCategory;
  createdAt: string;
}

export interface SongbookNote {
  songId: string;
  title: string;
  /** Optional custom musical key override for the GP worship team */
  customKey?: string;
  content: string;
  updatedAt: string;
}

export interface SongbookCustomLyrics {
  songId: string;
  lyrics: string;
  updatedAt: string;
}

export interface SongbookPreferences {
  fontSize: number;
  lastSongId: string;
  /** Display inline guitar chords above lyrics when available */
  showChords: boolean;
  updatedAt: string;
}

export interface SongbookUserData {
  preferences: SongbookPreferences;
  favorites: Record<string, SongbookFavorite>;
  notes: Record<string, SongbookNote>;
  /** User-pasted licensed/church lyrics & chords for 2026 songs or custom edits */
  customLyrics: Record<string, SongbookCustomLyrics>;
  /** User-created custom corinhos & GP worship songs */
  customSongs: SongbookEntry[];
  /** Ordered list of song IDs selected for the upcoming GP meeting setlist */
  setlistIds: string[];
}
