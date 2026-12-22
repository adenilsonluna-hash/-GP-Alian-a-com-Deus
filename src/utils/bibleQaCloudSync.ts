import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BibleQaFavorite,
  BibleQaHighlight,
  BibleQaNote,
  BibleQaPreferences,
  BibleQaSectionId,
  BibleQaUserData,
} from '../types/bibleQa';
import {
  BIBLE_QA_DEFAULT_FONT,
  clampBibleQaFontSize,
  sanitizeBibleQaNoteContent,
  sanitizeBibleQaSnapshot,
  sanitizeBibleQaThemeTag,
} from './bibleQaMath';

const MAX_ITEMS_LIMIT = 500;
const PREF_DOC_ID = 'reader';

const VALID_SECTIONS: BibleQaSectionId[] = [
  'conhecimentos-gerais',
  'salvacao-igreja-missoes',
  'conhece-sua-biblia',
];

function timestampToIso(value: unknown, fallback: string): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return fallback;
}

export async function loadBibleQaCloudData(
  userId: string,
  localFallback: BibleQaUserData
): Promise<BibleQaUserData> {
  const nowIso = new Date().toISOString();
  const basePath = `users/${userId}`;

  try {
    const prefRef = doc(db, 'users', userId, 'bibleQaPreferences', PREF_DOC_ID);
    const favQ = query(
      collection(db, 'users', userId, 'bibleQaFavorites'),
      limit(MAX_ITEMS_LIMIT)
    );
    const hlQ = query(
      collection(db, 'users', userId, 'bibleQaHighlights'),
      limit(MAX_ITEMS_LIMIT)
    );
    const noteQ = query(
      collection(db, 'users', userId, 'bibleQaNotes'),
      limit(MAX_ITEMS_LIMIT)
    );

    const [prefSnap, favSnap, hlSnap, noteSnap] = await Promise.all([
      getDoc(prefRef),
      getDocs(favQ),
      getDocs(hlQ),
      getDocs(noteQ),
    ]);

    const preferences: BibleQaPreferences = prefSnap.exists()
      ? {
          fontSize: clampBibleQaFontSize(
            Number(prefSnap.data().fontSize ?? localFallback.preferences.fontSize)
          ),
          lastQuestionNumber:
            typeof prefSnap.data().lastQuestionNumber === 'number' &&
            prefSnap.data().lastQuestionNumber >= 1 &&
            prefSnap.data().lastQuestionNumber <= 1001
              ? prefSnap.data().lastQuestionNumber
              : localFallback.preferences.lastQuestionNumber,
          readQuestionNumbers: localFallback.preferences.readQuestionNumbers,
          updatedAt: timestampToIso(prefSnap.data().updatedAt, nowIso),
        }
      : localFallback.preferences;

    const favorites: Record<string, BibleQaFavorite> = { ...localFallback.favorites };
    favSnap.forEach((docSnap) => {
      const data = docSnap.data();
      const qaKey = String(data.qaKey ?? docSnap.id);
      const sectionId = VALID_SECTIONS.includes(data.sectionId as BibleQaSectionId)
        ? (data.sectionId as BibleQaSectionId)
        : 'conhecimentos-gerais';
      favorites[qaKey] = {
        qaKey,
        questionNumber: Number(data.questionNumber ?? 1),
        questionSnapshot: String(data.questionSnapshot ?? ''),
        sectionId,
        createdAt: timestampToIso(data.createdAt, nowIso),
      };
    });

    const highlights: Record<string, BibleQaHighlight> = { ...localFallback.highlights };
    hlSnap.forEach((docSnap) => {
      const data = docSnap.data();
      const qaKey = String(data.qaKey ?? docSnap.id);
      highlights[qaKey] = {
        qaKey,
        questionNumber: Number(data.questionNumber ?? 1),
        color: data.color ?? 'gold',
        questionSnapshot: String(data.questionSnapshot ?? ''),
        updatedAt: timestampToIso(data.updatedAt, nowIso),
      };
    });

    const notes: Record<string, BibleQaNote> = { ...localFallback.notes };
    noteSnap.forEach((docSnap) => {
      const data = docSnap.data();
      const qaKey = String(data.qaKey ?? docSnap.id);
      notes[qaKey] = {
        qaKey,
        questionNumber: Number(data.questionNumber ?? 1),
        questionSnapshot: String(data.questionSnapshot ?? ''),
        content: String(data.content ?? ''),
        themeTag: String(data.themeTag ?? ''),
        updatedAt: timestampToIso(data.updatedAt, nowIso),
      };
    });

    return { preferences, favorites, highlights, notes };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `${basePath}/bibleQaPreferences`);
    throw err;
  }
}

export async function saveBibleQaPreferencesCloud(
  userId: string,
  prefs: BibleQaPreferences
): Promise<void> {
  const path = `users/${userId}/bibleQaPreferences/${PREF_DOC_ID}`;
  const ref = doc(db, 'users', userId, 'bibleQaPreferences', PREF_DOC_ID);
  try {
    const existing = await getDoc(ref);
    await setDoc(ref, {
      ownerId: userId,
      fontSize: clampBibleQaFontSize(prefs.fontSize ?? BIBLE_QA_DEFAULT_FONT),
      lastQuestionNumber: Math.max(1, Math.min(1001, Math.round(prefs.lastQuestionNumber || 1))),
      readCount: Math.max(0, Math.min(1001, prefs.readQuestionNumbers.length)),
      createdAt: existing.exists()
        ? existing.data().createdAt ?? serverTimestamp()
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function setBibleQaFavoriteCloud(
  userId: string,
  favorite: BibleQaFavorite | null,
  qaKey: string
): Promise<void> {
  const path = `users/${userId}/bibleQaFavorites/${qaKey}`;
  const ref = doc(db, 'users', userId, 'bibleQaFavorites', qaKey);
  try {
    if (!favorite) {
      await deleteDoc(ref);
      return;
    }
    await setDoc(ref, {
      ownerId: userId,
      qaKey: favorite.qaKey,
      questionNumber: favorite.questionNumber,
      questionSnapshot: sanitizeBibleQaSnapshot(favorite.questionSnapshot),
      sectionId: favorite.sectionId,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, favorite ? OperationType.WRITE : OperationType.DELETE, path);
  }
}

export async function setBibleQaHighlightCloud(
  userId: string,
  highlight: BibleQaHighlight | null,
  qaKey: string
): Promise<void> {
  const path = `users/${userId}/bibleQaHighlights/${qaKey}`;
  const ref = doc(db, 'users', userId, 'bibleQaHighlights', qaKey);
  try {
    if (!highlight) {
      await deleteDoc(ref);
      return;
    }
    const existing = await getDoc(ref);
    await setDoc(ref, {
      ownerId: userId,
      qaKey: highlight.qaKey,
      questionNumber: highlight.questionNumber,
      color: highlight.color,
      questionSnapshot: sanitizeBibleQaSnapshot(highlight.questionSnapshot),
      createdAt: existing.exists()
        ? existing.data().createdAt ?? serverTimestamp()
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, highlight ? OperationType.WRITE : OperationType.DELETE, path);
  }
}

export async function setBibleQaNoteCloud(
  userId: string,
  note: BibleQaNote | null,
  qaKey: string
): Promise<void> {
  const path = `users/${userId}/bibleQaNotes/${qaKey}`;
  const ref = doc(db, 'users', userId, 'bibleQaNotes', qaKey);
  try {
    if (!note) {
      await deleteDoc(ref);
      return;
    }
    const existing = await getDoc(ref);
    await setDoc(ref, {
      ownerId: userId,
      qaKey: note.qaKey,
      questionNumber: note.questionNumber,
      questionSnapshot: sanitizeBibleQaSnapshot(note.questionSnapshot),
      content: sanitizeBibleQaNoteContent(note.content),
      themeTag: sanitizeBibleQaThemeTag(note.themeTag),
      createdAt: existing.exists()
        ? existing.data().createdAt ?? serverTimestamp()
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, note ? OperationType.WRITE : OperationType.DELETE, path);
  }
}
