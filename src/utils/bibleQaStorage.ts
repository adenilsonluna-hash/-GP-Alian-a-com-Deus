import { BibleQaUserData } from '../types/bibleQa';
import { BIBLE_QA_DEFAULT_FONT, clampBibleQaFontSize } from './bibleQaMath';
import { readCloudValue, writeCloudValue } from './cloudStore';

export function createDefaultBibleQaUserData(): BibleQaUserData {
  return {
    preferences: {
      fontSize: BIBLE_QA_DEFAULT_FONT,
      lastQuestionNumber: 1,
      readQuestionNumbers: [],
      updatedAt: new Date().toISOString(),
    },
    favorites: {},
    highlights: {},
    notes: {},
  };
}

export function loadBibleQaUserData(): BibleQaUserData {
  const fallback = createDefaultBibleQaUserData();
  try {
    const parsed = readCloudValue<Partial<BibleQaUserData>>('bible_qa_data');
    if (!parsed || typeof parsed !== 'object') return fallback;
    const prefs = parsed.preferences;
    const readNumbers = Array.isArray(prefs?.readQuestionNumbers)
      ? Array.from(
          new Set(
            prefs.readQuestionNumbers
              .map((n) => Number(n))
              .filter((n) => Number.isInteger(n) && n >= 1 && n <= 1001)
          )
        )
      : [];

    return {
      preferences: {
        fontSize: clampBibleQaFontSize(prefs?.fontSize ?? BIBLE_QA_DEFAULT_FONT),
        lastQuestionNumber:
          typeof prefs?.lastQuestionNumber === 'number' &&
          prefs.lastQuestionNumber >= 1 &&
          prefs.lastQuestionNumber <= 1001
            ? prefs.lastQuestionNumber
            : 1,
        readQuestionNumbers: readNumbers,
        updatedAt: typeof prefs?.updatedAt === 'string' ? prefs.updatedAt : fallback.preferences.updatedAt,
      },
      favorites:
        parsed.favorites && typeof parsed.favorites === 'object' ? parsed.favorites : {},
      highlights:
        parsed.highlights && typeof parsed.highlights === 'object' ? parsed.highlights : {},
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
    };
  } catch {
    return fallback;
  }
}

export function saveBibleQaUserData(data: BibleQaUserData): void {
  writeCloudValue('bible_qa_data', data);
}

export function markBibleQaQuestionRead(
  current: BibleQaUserData,
  questionNumber: number
): BibleQaUserData {
  const safeNum = Math.max(1, Math.min(1001, Math.round(questionNumber)));
  const alreadyRead = current.preferences.readQuestionNumbers.includes(safeNum);
  const nextRead = alreadyRead
    ? current.preferences.readQuestionNumbers
    : [...current.preferences.readQuestionNumbers, safeNum];

  return {
    ...current,
    preferences: {
      ...current.preferences,
      lastQuestionNumber: safeNum,
      readQuestionNumbers: nextRead,
      updatedAt: new Date().toISOString(),
    },
  };
}
