import { HymnalUserData } from '../types/hymnal';
import { clampHymnalFontSize, clampHymnNumber, HYMNAL_FONT_DEFAULT } from './hymnalMath';

const HYMNAL_USER_DATA_KEY = 'gp_alianca_cantor_cristao_v1';

export function createDefaultHymnalUserData(): HymnalUserData {
  return {
    preferences: {
      fontSize: HYMNAL_FONT_DEFAULT,
      lastHymnNumber: 1,
      updatedAt: new Date().toISOString(),
    },
    favorites: {},
    notes: {},
  };
}

export function loadLocalHymnalUserData(): HymnalUserData {
  const fallback = createDefaultHymnalUserData();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(HYMNAL_USER_DATA_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<HymnalUserData>;
    return {
      preferences: {
        fontSize: clampHymnalFontSize(parsed.preferences?.fontSize ?? HYMNAL_FONT_DEFAULT),
        lastHymnNumber: clampHymnNumber(parsed.preferences?.lastHymnNumber ?? 1),
        updatedAt: parsed.preferences?.updatedAt ?? fallback.preferences.updatedAt,
      },
      favorites:
        parsed.favorites && typeof parsed.favorites === 'object' ? parsed.favorites : {},
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
    };
  } catch {
    return fallback;
  }
}

export function saveLocalHymnalUserData(data: HymnalUserData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HYMNAL_USER_DATA_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues cleanly
  }
}
