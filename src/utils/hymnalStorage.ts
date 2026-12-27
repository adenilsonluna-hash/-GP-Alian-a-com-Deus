import { HymnalUserData } from '../types/hymnal';
import { readCloudValue, writeCloudValue } from './cloudStore';
import { clampHymnalFontSize, clampHymnNumber, HYMNAL_FONT_DEFAULT } from './hymnalMath';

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
  try {
    const parsed = readCloudValue<Partial<HymnalUserData>>('hymnal_user_data');
    if (!parsed || typeof parsed !== 'object') return fallback;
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
  writeCloudValue('hymnal_user_data', data);
}
