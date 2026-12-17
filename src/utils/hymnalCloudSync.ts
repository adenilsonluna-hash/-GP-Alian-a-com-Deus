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
import { HymnalFavorite, HymnalNote } from '../types/hymnal';
import {
  clampHymnNumber,
  sanitizeHymnExcerpt,
  sanitizeHymnNoteContent,
  sanitizeHymnTitle,
} from './hymnalMath';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

export async function saveCloudHymnalFavorite(
  uid: string,
  item: Omit<HymnalFavorite, 'createdAt'>
): Promise<void> {
  const path = `users/${uid}/hymnalFavorites/${item.hymnKey}`;
  const ref = doc(db, 'users', uid, 'hymnalFavorites', item.hymnKey);
  const title = sanitizeHymnTitle(item.title);
  const firstLine = sanitizeHymnExcerpt(item.firstLine) || title;
  const hymnNumber = clampHymnNumber(item.hymnNumber);
  if (!title) return;

  try {
    await setDoc(ref, {
      ownerId: uid,
      hymnKey: item.hymnKey,
      hymnNumber,
      title,
      firstLine,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudHymnalFavorite(uid: string, hymnKey: string): Promise<void> {
  const path = `users/${uid}/hymnalFavorites/${hymnKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'hymnalFavorites', hymnKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudHymnalNote(
  uid: string,
  item: Omit<HymnalNote, 'updatedAt'>
): Promise<void> {
  const content = sanitizeHymnNoteContent(item.content);
  if (!content) return;
  const title = sanitizeHymnTitle(item.title);
  if (!title) return;

  const path = `users/${uid}/hymnalNotes/${item.hymnKey}`;
  const ref = doc(db, 'users', uid, 'hymnalNotes', item.hymnKey);
  const hymnNumber = clampHymnNumber(item.hymnNumber);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        hymnKey: item.hymnKey,
        hymnNumber,
        title,
        content,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title,
        content,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudHymnalNote(uid: string, hymnKey: string): Promise<void> {
  const path = `users/${uid}/hymnalNotes/${hymnKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'hymnalNotes', hymnKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface HymnalCloudCallbacks {
  onFavorites: (favorites: Record<string, HymnalFavorite>) => void;
  onNotes: (notes: Record<string, HymnalNote>) => void;
  onError: (err: Error) => void;
}

/**
 * Subscribes to live Firestore updates for a signed-in user's private Cantor Cristão
 * favorites and personal notes (owner-scoped with `where('ownerId', '==', uid)` and `limit(500)`).
 */
export function subscribeToCloudHymnalData(
  uid: string,
  callbacks: HymnalCloudCallbacks
): () => void {
  const unsubscribers: Array<() => void> = [];

  const favPath = `users/${uid}/hymnalFavorites`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'hymnalFavorites'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const map: Record<string, HymnalFavorite> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const key = String(d.hymnKey || docSnap.id);
          map[key] = {
            hymnKey: key,
            hymnNumber: clampHymnNumber(Number(d.hymnNumber || 1)),
            title: String(d.title || ''),
            firstLine: String(d.firstLine || ''),
            createdAt: toIsoString(d.createdAt),
          };
        });
        callbacks.onFavorites(map);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, favPath);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  const notesPath = `users/${uid}/hymnalNotes`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'hymnalNotes'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const map: Record<string, HymnalNote> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const key = String(d.hymnKey || docSnap.id);
          map[key] = {
            hymnKey: key,
            hymnNumber: clampHymnNumber(Number(d.hymnNumber || 1)),
            title: String(d.title || ''),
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

  return () => {
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}
