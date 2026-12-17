import { BUILTIN_SONGBOOK_ENTRIES } from '../data/songbookCatalog';
import { SongbookEntry, SongbookUserData } from '../types/songbook';
import { clampSongbookFontSize, SONGBOOK_FONT_DEFAULT } from './songbookMath';

const SONGBOOK_STORAGE_KEY = 'gp_alianca_corinhos_v1';

export function createDefaultSongbookUserData(): SongbookUserData {
  return {
    preferences: {
      fontSize: SONGBOOK_FONT_DEFAULT,
      lastSongId: BUILTIN_SONGBOOK_ENTRIES[0]?.id ?? 'corinho_deus_esta_aqui',
      showChords: true,
      updatedAt: new Date().toISOString(),
    },
    favorites: {},
    notes: {},
    customLyrics: {},
    customSongs: [],
    setlistIds: [],
  };
}

export function loadLocalSongbookUserData(): SongbookUserData {
  const fallback = createDefaultSongbookUserData();
  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(SONGBOOK_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SongbookUserData>;

    const customSongs: SongbookEntry[] = Array.isArray(parsed.customSongs)
      ? parsed.customSongs.filter(
          (item): item is SongbookEntry =>
            Boolean(item && typeof item.id === 'string' && typeof item.title === 'string')
        )
      : [];

    const setlistIds: string[] = Array.isArray(parsed.setlistIds)
      ? parsed.setlistIds.filter((id): id is string => typeof id === 'string')
      : [];

    return {
      preferences: {
        fontSize: clampSongbookFontSize(parsed.preferences?.fontSize ?? SONGBOOK_FONT_DEFAULT),
        lastSongId:
          typeof parsed.preferences?.lastSongId === 'string' && parsed.preferences.lastSongId
            ? parsed.preferences.lastSongId
            : fallback.preferences.lastSongId,
        showChords:
          typeof parsed.preferences?.showChords === 'boolean'
            ? parsed.preferences.showChords
            : true,
        updatedAt: parsed.preferences?.updatedAt || fallback.preferences.updatedAt,
      },
      favorites:
        parsed.favorites && typeof parsed.favorites === 'object' ? parsed.favorites : {},
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      customLyrics:
        parsed.customLyrics && typeof parsed.customLyrics === 'object'
          ? parsed.customLyrics
          : {},
      customSongs,
      setlistIds,
    };
  } catch {
    return fallback;
  }
}

export function saveLocalSongbookUserData(data: SongbookUserData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SONGBOOK_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}
