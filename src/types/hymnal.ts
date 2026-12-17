export interface HymnRawEntry {
  id: number;
  title: string;
  lyrics: string;
}

export interface HymnStanza {
  type: 'verse' | 'chorus';
  /** Sequential stanza number (1, 2, 3...) for regular verses; omitted for chorus */
  number?: number;
  lines: string[];
}

export interface ParsedHymn {
  id: number;
  title: string;
  lyrics: string;
  stanzas: HymnStanza[];
  firstLine: string;
  hasChorus: boolean;
}

export interface HymnalFavorite {
  hymnKey: string;
  hymnNumber: number;
  title: string;
  firstLine: string;
  createdAt: string;
}

export interface HymnalNote {
  hymnKey: string;
  hymnNumber: number;
  title: string;
  content: string;
  updatedAt: string;
}

export interface HymnalPreferences {
  fontSize: number;
  lastHymnNumber: number;
  updatedAt: string;
}

export interface HymnalUserData {
  preferences: HymnalPreferences;
  favorites: Record<string, HymnalFavorite>;
  notes: Record<string, HymnalNote>;
}

export interface HymnalRangeGroup {
  id: string;
  label: string;
  start: number;
  end: number;
}

export interface HymnSearchResult {
  hymn: ParsedHymn;
  matchKind: 'number' | 'title' | 'lyrics';
  snippet: string;
}
