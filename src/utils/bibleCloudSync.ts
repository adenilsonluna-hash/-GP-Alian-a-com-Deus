import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BibleFavorite,
  BibleHighlight,
  BibleHighlightColor,
  BibleNote,
  BiblePreferences,
} from '../types/bible';
import {
  BIBLE_REF_MAX_LENGTH,
  clampBibleFontSize,
  sanitizeBibleNoteContent,
  sanitizeBibleTextSnapshot,
} from './bibleMath';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

/**
 * Ensures the owner-only root user profile document exists so Master Gate
 * rules (exists(/users/{uid})) pass for all private Bible subcollections.
 */
export async function ensureUserProfileDoc(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Membro GP')
    .trim()
    .slice(0, 120);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        displayName: displayName || 'Membro GP',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.displayName !== displayName && displayName) {
      await updateDoc(ref, {
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudBiblePreferences(
  uid: string,
  prefs: BiblePreferences
): Promise<void> {
  const path = `users/${uid}/biblePreferences/reader`;
  const ref = doc(db, 'users', uid, 'biblePreferences', 'reader');
  const fontSize = clampBibleFontSize(prefs.fontSize);
  const lastChapter = Math.min(150, Math.max(1, Math.round(prefs.lastChapter)));
  const lastBookId = prefs.lastBookId.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'sl';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        fontSize,
        lastBookId,
        lastChapter,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        fontSize,
        lastBookId,
        lastChapter,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudBibleHighlight(
  uid: string,
  item: Omit<BibleHighlight, 'updatedAt'>
): Promise<void> {
  const path = `users/${uid}/bibleHighlights/${item.verseKey}`;
  const ref = doc(db, 'users', uid, 'bibleHighlights', item.verseKey);
  const referenceLabel = item.referenceLabel.trim().slice(0, BIBLE_REF_MAX_LENGTH);
  const textSnapshot = sanitizeBibleTextSnapshot(item.textSnapshot);
  if (!textSnapshot) return;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        verseKey: item.verseKey,
        bookId: item.bookId,
        chapter: item.chapter,
        verse: item.verse,
        color: item.color,
        referenceLabel,
        textSnapshot,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        color: item.color,
        referenceLabel,
        textSnapshot,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudBibleHighlight(uid: string, verseKey: string): Promise<void> {
  const path = `users/${uid}/bibleHighlights/${verseKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bibleHighlights', verseKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudBibleNote(
  uid: string,
  item: Omit<BibleNote, 'updatedAt'>
): Promise<void> {
  const content = sanitizeBibleNoteContent(item.content);
  if (!content) return;

  const path = `users/${uid}/bibleNotes/${item.verseKey}`;
  const ref = doc(db, 'users', uid, 'bibleNotes', item.verseKey);
  const referenceLabel = item.referenceLabel.trim().slice(0, BIBLE_REF_MAX_LENGTH);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        verseKey: item.verseKey,
        bookId: item.bookId,
        chapter: item.chapter,
        verse: item.verse,
        referenceLabel,
        content,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        content,
        referenceLabel,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudBibleNote(uid: string, verseKey: string): Promise<void> {
  const path = `users/${uid}/bibleNotes/${verseKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bibleNotes', verseKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudBibleFavorite(
  uid: string,
  item: Omit<BibleFavorite, 'createdAt'>
): Promise<void> {
  const textSnapshot = sanitizeBibleTextSnapshot(item.textSnapshot);
  if (!textSnapshot) return;

  const path = `users/${uid}/bibleFavorites/${item.verseKey}`;
  const ref = doc(db, 'users', uid, 'bibleFavorites', item.verseKey);
  const referenceLabel = item.referenceLabel.trim().slice(0, BIBLE_REF_MAX_LENGTH);

  try {
    await setDoc(ref, {
      ownerId: uid,
      verseKey: item.verseKey,
      bookId: item.bookId,
      chapter: item.chapter,
      verse: item.verse,
      referenceLabel,
      textSnapshot,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudBibleFavorite(uid: string, verseKey: string): Promise<void> {
  const path = `users/${uid}/bibleFavorites/${verseKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bibleFavorites', verseKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface BibleCloudCallbacks {
  onPreferences: (prefs: BiblePreferences) => void;
  onHighlights: (highlights: Record<string, BibleHighlight>) => void;
  onNotes: (notes: Record<string, BibleNote>) => void;
  onFavorites: (favorites: Record<string, BibleFavorite>) => void;
  onError: (err: Error) => void;
}

/**
 * Subscribes to live Firestore updates for a signed-in user's private Bible data.
 * All queries are owner-scoped (`where('ownerId', '==', uid)`) and bounded with `limit(500)`.
 */
export function subscribeToCloudBibleData(
  uid: string,
  callbacks: BibleCloudCallbacks
): () => void {
  const unsubscribers: Array<() => void> = [];

  const prefPath = `users/${uid}/biblePreferences/reader`;
  unsubscribers.push(
    onSnapshot(
      doc(db, 'users', uid, 'biblePreferences', 'reader'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        callbacks.onPreferences({
          fontSize: clampBibleFontSize(Number(d.fontSize ?? 18)),
          lastBookId: typeof d.lastBookId === 'string' ? d.lastBookId : 'sl',
          lastChapter: typeof d.lastChapter === 'number' ? d.lastChapter : 23,
          updatedAt: toIsoString(d.updatedAt),
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, prefPath);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  const highlightsPath = `users/${uid}/bibleHighlights`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'bibleHighlights'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const map: Record<string, BibleHighlight> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const key = String(d.verseKey || docSnap.id);
          map[key] = {
            verseKey: key,
            bookId: String(d.bookId || ''),
            chapter: Number(d.chapter || 1),
            verse: Number(d.verse || 1),
            color: (d.color as BibleHighlightColor) || 'gold',
            referenceLabel: String(d.referenceLabel || ''),
            textSnapshot: String(d.textSnapshot || ''),
            updatedAt: toIsoString(d.updatedAt),
          };
        });
        callbacks.onHighlights(map);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, highlightsPath);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  const notesPath = `users/${uid}/bibleNotes`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'bibleNotes'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const map: Record<string, BibleNote> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const key = String(d.verseKey || docSnap.id);
          map[key] = {
            verseKey: key,
            bookId: String(d.bookId || ''),
            chapter: Number(d.chapter || 1),
            verse: Number(d.verse || 1),
            referenceLabel: String(d.referenceLabel || ''),
            content: String(d.content || ''),
            updatedAt: toIsoString(d.updatedAt),
          };
        });
        callbacks.onNotes(map);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, notesPath);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  const favoritesPath = `users/${uid}/bibleFavorites`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'bibleFavorites'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const map: Record<string, BibleFavorite> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const key = String(d.verseKey || docSnap.id);
          map[key] = {
            verseKey: key,
            bookId: String(d.bookId || ''),
            chapter: Number(d.chapter || 1),
            verse: Number(d.verse || 1),
            referenceLabel: String(d.referenceLabel || ''),
            textSnapshot: String(d.textSnapshot || ''),
            createdAt: toIsoString(d.createdAt),
          };
        });
        callbacks.onFavorites(map);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, favoritesPath);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  return () => {
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}
