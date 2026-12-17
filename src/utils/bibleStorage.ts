import { BibleCorpusMap, BibleUserData, BibleVerse } from '../types/bible';
import { BIBLE_FONT_DEFAULT, clampBibleFontSize } from './bibleMath';

const LOCAL_USER_DATA_KEY = 'gp_alianca_bible_ara_user_data_v1';
const IDB_NAME = 'gp_alianca_bible_ara_db';
const IDB_VERSION = 2;
const IDB_STORE = 'licensed_corpus';
const IDB_CHAPTER_STORE = 'chapter_cache';
const IDB_KEY = 'ara_full_corpus_v1';

export const DEFAULT_BIBLE_USER_DATA: BibleUserData = {
  preferences: {
    fontSize: BIBLE_FONT_DEFAULT,
    lastBookId: 'sl',
    lastChapter: 23,
  },
  highlights: {},
  notes: {},
  favorites: {},
};

export function loadLocalBibleUserData(): BibleUserData {
  try {
    const raw = localStorage.getItem(LOCAL_USER_DATA_KEY);
    if (!raw) return DEFAULT_BIBLE_USER_DATA;
    const parsed = JSON.parse(raw) as Partial<BibleUserData>;
    return {
      preferences: {
        fontSize: clampBibleFontSize(parsed.preferences?.fontSize ?? BIBLE_FONT_DEFAULT),
        lastBookId:
          typeof parsed.preferences?.lastBookId === 'string' && parsed.preferences.lastBookId
            ? parsed.preferences.lastBookId
            : 'sl',
        lastChapter:
          typeof parsed.preferences?.lastChapter === 'number' && parsed.preferences.lastChapter >= 1
            ? parsed.preferences.lastChapter
            : 23,
        updatedAt: parsed.preferences?.updatedAt,
      },
      highlights: parsed.highlights && typeof parsed.highlights === 'object' ? parsed.highlights : {},
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      favorites: parsed.favorites && typeof parsed.favorites === 'object' ? parsed.favorites : {},
    };
  } catch {
    return DEFAULT_BIBLE_USER_DATA;
  }
}

export function saveLocalBibleUserData(data: BibleUserData): void {
  try {
    localStorage.setItem(LOCAL_USER_DATA_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues on private browsing
  }
}

function openCorpusDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível neste navegador.'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
      if (!db.objectStoreNames.contains(IDB_CHAPTER_STORE)) {
        db.createObjectStore(IDB_CHAPTER_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erro ao abrir armazenamento local.'));
  });
}

export async function loadCachedAraChapter(cacheKey: string): Promise<BibleVerse[] | null> {
  try {
    const db = await openCorpusDb();
    return await new Promise<BibleVerse[] | null>((resolve) => {
      const tx = db.transaction(IDB_CHAPTER_STORE, 'readonly');
      const store = tx.objectStore(IDB_CHAPTER_STORE);
      const getReq = store.get(cacheKey);
      getReq.onsuccess = () => {
        const result = getReq.result as BibleVerse[] | undefined;
        resolve(Array.isArray(result) && result.length > 0 ? result : null);
      };
      getReq.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function saveCachedAraChapter(cacheKey: string, verses: BibleVerse[]): Promise<void> {
  if (!verses.length) return;
  try {
    const db = await openCorpusDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_CHAPTER_STORE, 'readwrite');
      const store = tx.objectStore(IDB_CHAPTER_STORE);
      const putReq = store.put(verses, cacheKey);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => resolve();
    });
  } catch {
    // Cache is best-effort
  }
}

export async function loadLicensedAraCorpusFromDevice(): Promise<BibleCorpusMap | null> {
  try {
    const db = await openCorpusDb();
    return await new Promise<BibleCorpusMap | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const getReq = store.get(IDB_KEY);
      getReq.onsuccess = () => {
        const result = getReq.result as BibleCorpusMap | undefined;
        resolve(result && typeof result === 'object' ? result : null);
      };
      getReq.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function saveLicensedAraCorpusToDevice(corpus: BibleCorpusMap): Promise<void> {
  const db = await openCorpusDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const putReq = store.put(corpus, IDB_KEY);
    putReq.onsuccess = () => resolve();
    putReq.onerror = () => reject(putReq.error ?? new Error('Erro ao salvar texto ARA no dispositivo.'));
  });
}

export async function clearLicensedAraCorpusFromDevice(): Promise<void> {
  try {
    const db = await openCorpusDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const delReq = store.delete(IDB_KEY);
      delReq.onsuccess = () => resolve();
      delReq.onerror = () => resolve();
    });
  } catch {
    // Ignore cleanup errors
  }
}
