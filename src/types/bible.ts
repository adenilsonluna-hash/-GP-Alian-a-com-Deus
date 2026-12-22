export type BibleTestament = 'AT' | 'NT';

export type BibleBookGroup =
  | 'Pentateuco'
  | 'Históricos'
  | 'Poéticos'
  | 'Profetas Maiores'
  | 'Profetas Menores'
  | 'Evangelhos'
  | 'Histórico'
  | 'Cartas de Paulo'
  | 'Cartas Gerais'
  | 'Profético';

export interface BibleBookMeta {
  /** Canonical lowercase alphanumeric ID matching Firestore rules (^[a-z0-9]+$) */
  id: string;
  /** Standard USFM 3-letter code for API.Bible */
  usfm: string;
  /** Full Portuguese name (SBB ARA standard) */
  name: string;
  /** Standard Portuguese abbreviation */
  abbrev: string;
  /** Alternative abbreviations / search aliases */
  aliases: string[];
  testament: BibleTestament;
  group: BibleBookGroup;
  chaptersCount: number;
  order: number;
}

export interface BibleVerse {
  verse: number;
  text: string;
}

export type BibleCorpusSource = 'api-bible' | 'bolls-ara' | 'local-licensed' | 'sbb-sample';

export interface BibleChapterContent {
  bookId: string;
  chapter: number;
  verses: BibleVerse[];
  source: BibleCorpusSource;
  /** True when only selected verified SBB citation verses are present for this chapter */
  isPartialExcerpt?: boolean;
  copyright: string;
}

/** In-memory/IndexedDB map: bookId -> chapterNumber -> BibleVerse[] */
export type BibleCorpusMap = Record<string, Record<number, BibleVerse[]>>;

export type BibleHighlightColor = 'gold' | 'emerald' | 'sky' | 'rose' | 'violet';

export interface BiblePreferences {
  fontSize: number;
  lastBookId: string;
  lastChapter: number;
  updatedAt?: string;
}

export interface BibleHighlight {
  verseKey: string;
  bookId: string;
  chapter: number;
  verse: number;
  color: BibleHighlightColor;
  referenceLabel: string;
  textSnapshot: string;
  updatedAt: string;
}

export interface BibleNote {
  verseKey: string;
  bookId: string;
  chapter: number;
  verse: number;
  referenceLabel: string;
  content: string;
  updatedAt: string;
}

export interface BibleFavorite {
  verseKey: string;
  bookId: string;
  chapter: number;
  verse: number;
  referenceLabel: string;
  textSnapshot: string;
  createdAt: string;
}

export interface BibleUserData {
  preferences: BiblePreferences;
  highlights: Record<string, BibleHighlight>;
  notes: Record<string, BibleNote>;
  favorites: Record<string, BibleFavorite>;
}

export interface BibleSearchResult {
  verseKey: string;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  referenceLabel: string;
  text: string;
  source: BibleCorpusSource;
  matchedBy: 'reference' | 'text' | 'theme';
}

export interface BibleApiStatus {
  apiConfigured: boolean;
  provider?: 'api-bible' | 'bolls-ara';
  bibleName: string;
  bibleId: string | null;
  totalBooks?: number;
  totalChapters?: number;
  copyright: string;
  message?: string;
}

export interface BibleNavigationTarget {
  bookId: string;
  bookName?: string;
  chapter: number;
  verse?: number;
}

