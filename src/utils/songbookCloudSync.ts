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
  SongbookCategory,
  SongbookCustomLyrics,
  SongbookEntry,
  SongbookFavorite,
  SongbookMoment,
  SongbookNote,
} from '../types/songbook';
import {
  isValidSongId,
  sanitizeSongText,
  SONGBOOK_LYRICS_MAX_LENGTH,
  SONGBOOK_NOTE_MAX_LENGTH,
} from './songbookMath';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

export async function saveCloudSongbookFavorite(
  uid: string,
  item: Omit<SongbookFavorite, 'createdAt'>
): Promise<void> {
  if (!isValidSongId(item.songId)) return;
  const title = sanitizeSongText(item.title, 140);
  const artist = sanitizeSongText(item.artist, 140) || 'GP Aliança com Deus';
  if (!title) return;

  const path = `users/${uid}/songbookFavorites/${item.songId}`;
  const ref = doc(db, 'users', uid, 'songbookFavorites', item.songId);

  try {
    await setDoc(ref, {
      ownerId: uid,
      songId: item.songId,
      title,
      artist,
      category: item.category,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudSongbookFavorite(uid: string, songId: string): Promise<void> {
  if (!isValidSongId(songId)) return;
  const path = `users/${uid}/songbookFavorites/${songId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'songbookFavorites', songId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudSongbookNote(
  uid: string,
  payload: {
    songId: string;
    title: string;
    customKey?: string;
    content?: string;
    customLyrics?: string;
  }
): Promise<void> {
  if (!isValidSongId(payload.songId)) return;
  const title = sanitizeSongText(payload.title, 140);
  if (!title) return;

  const customKey = sanitizeSongText(payload.customKey ?? '', 12);
  const content = sanitizeSongText(payload.content ?? '', SONGBOOK_NOTE_MAX_LENGTH);
  const customLyrics = sanitizeSongText(payload.customLyrics ?? '', SONGBOOK_LYRICS_MAX_LENGTH);

  const path = `users/${uid}/songbookNotes/${payload.songId}`;
  const ref = doc(db, 'users', uid, 'songbookNotes', payload.songId);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        songId: payload.songId,
        title,
        customKey,
        content,
        customLyrics,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title,
        customKey,
        content,
        customLyrics,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudSongbookNote(uid: string, songId: string): Promise<void> {
  if (!isValidSongId(songId)) return;
  const path = `users/${uid}/songbookNotes/${songId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'songbookNotes', songId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudCustomSong(uid: string, song: SongbookEntry): Promise<void> {
  if (!isValidSongId(song.id)) return;
  const title = sanitizeSongText(song.title, 140);
  const artist = sanitizeSongText(song.artist, 140) || 'Meu GP';
  const keySignature = sanitizeSongText(song.keySignature, 12) || 'G';
  const bibleReference = sanitizeSongText(song.bibleReference ?? '', 120);
  const lyrics = sanitizeSongText(song.lyrics ?? '', SONGBOOK_LYRICS_MAX_LENGTH);
  if (!title || !lyrics) return;

  const path = `users/${uid}/songbookCustomSongs/${song.id}`;
  const ref = doc(db, 'users', uid, 'songbookCustomSongs', song.id);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        songId: song.id,
        title,
        artist,
        moment: song.moment,
        keySignature,
        bibleReference,
        lyrics,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title,
        artist,
        moment: song.moment,
        keySignature,
        bibleReference,
        lyrics,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudCustomSong(uid: string, songId: string): Promise<void> {
  if (!isValidSongId(songId)) return;
  const path = `users/${uid}/songbookCustomSongs/${songId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'songbookCustomSongs', songId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface SongbookCloudCallbacks {
  onFavorites: (favorites: Record<string, SongbookFavorite>) => void;
  onNotesAndLyrics: (
    notes: Record<string, SongbookNote>,
    customLyrics: Record<string, SongbookCustomLyrics>
  ) => void;
  onCustomSongs: (songs: SongbookEntry[]) => void;
  onError: (err: Error) => void;
}

export function subscribeToCloudSongbookData(
  uid: string,
  callbacks: SongbookCloudCallbacks
): () => void {
  const unsubscribers: Array<() => void> = [];

  const favPath = `users/${uid}/songbookFavorites`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'songbookFavorites'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const map: Record<string, SongbookFavorite> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const songId = String(d.songId || docSnap.id);
          map[songId] = {
            songId,
            title: String(d.title || ''),
            artist: String(d.artist || ''),
            category: (d.category as SongbookCategory) || 'corinho-tradicional',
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

  const notesPath = `users/${uid}/songbookNotes`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'songbookNotes'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const notesMap: Record<string, SongbookNote> = {};
        const lyricsMap: Record<string, SongbookCustomLyrics> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const songId = String(d.songId || docSnap.id);
          const updatedAt = toIsoString(d.updatedAt);
          const content = String(d.content || '').trim();
          const customKey = String(d.customKey || '').trim();
          const customLyrics = String(d.customLyrics || '').trim();

          if (content || customKey) {
            notesMap[songId] = {
              songId,
              title: String(d.title || ''),
              customKey: customKey || undefined,
              content,
              updatedAt,
            };
          }
          if (customLyrics) {
            lyricsMap[songId] = {
              songId,
              lyrics: customLyrics,
              updatedAt,
            };
          }
        });
        callbacks.onNotesAndLyrics(notesMap, lyricsMap);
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

  const customPath = `users/${uid}/songbookCustomSongs`;
  unsubscribers.push(
    onSnapshot(
      query(
        collection(db, 'users', uid, 'songbookCustomSongs'),
        where('ownerId', '==', uid),
        limit(500)
      ),
      (snap) => {
        const songs: SongbookEntry[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          songs.push({
            id: String(d.songId || docSnap.id),
            title: String(d.title || ''),
            artist: String(d.artist || 'Meu GP'),
            category: 'meu-gp',
            moment: (d.moment as SongbookMoment) || 'adoracao',
            keySignature: String(d.keySignature || 'G'),
            bibleReference: String(d.bibleReference || '') || undefined,
            lyrics: String(d.lyrics || ''),
            isCustom: true,
            createdAt: toIsoString(d.createdAt),
          });
        });
        callbacks.onCustomSongs(songs);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, customPath);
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
