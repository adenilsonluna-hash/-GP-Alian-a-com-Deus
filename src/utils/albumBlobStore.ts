/**
 * IndexedDB binary store for full-resolution photos and user-provided authorized audio files.
 * Keeps full binary payloads off Supabase JSON rows while enabling reliable offline/pending
 * Google Drive uploads, full-resolution Cinema presentations, and client-side video export.
 */

const DB_NAME = 'gp_alianca_album_blobs_v1';
const DB_VERSION = 1;
const STORE_PHOTOS = 'photos';
const STORE_AUDIO = 'audio';

function openBlobDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
          db.createObjectStore(STORE_PHOTOS);
        }
        if (!db.objectStoreNames.contains(STORE_AUDIO)) {
          db.createObjectStore(STORE_AUDIO);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function putBlob(storeName: string, key: string, blob: Blob): Promise<void> {
  const db = await openBlobDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function getBlob(storeName: string, key: string): Promise<Blob | null> {
  const db = await openBlobDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function deleteBlob(storeName: string, key: string): Promise<void> {
  const db = await openBlobDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveAlbumPhotoBlob(photoId: string, blob: Blob): Promise<void> {
  await putBlob(STORE_PHOTOS, photoId, blob);
}

export async function loadAlbumPhotoBlob(photoId: string): Promise<Blob | null> {
  return getBlob(STORE_PHOTOS, photoId);
}

export async function deleteAlbumPhotoBlob(photoId: string): Promise<void> {
  await deleteBlob(STORE_PHOTOS, photoId);
}

export async function saveCustomAudioBlob(audioId: string, blob: Blob): Promise<void> {
  await putBlob(STORE_AUDIO, audioId, blob);
}

export async function loadCustomAudioBlob(audioId: string): Promise<Blob | null> {
  return getBlob(STORE_AUDIO, audioId);
}

export async function deleteCustomAudioBlob(audioId: string): Promise<void> {
  await deleteBlob(STORE_AUDIO, audioId);
}

/**
 * Generates a deterministic SHA-256 fingerprint (or fallback hash) of a file
 * for reliable duplicate photo detection both locally and in Google Drive.
 */
export async function computeBlobContentHash(blob: Blob): Promise<string> {
  try {
    const buffer = await blob.arrayBuffer();
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 32);
    }
    const bytes = new Uint8Array(buffer);
    let h = 2166136261;
    const step = Math.max(1, Math.floor(bytes.length / 4096));
    for (let i = 0; i < bytes.length; i += step) {
      h ^= bytes[i];
      h = Math.imul(h, 16777619);
    }
    return `fnv_${(h >>> 0).toString(16)}_${blob.size}`;
  } catch {
    return `size_${blob.size}_${Date.now()}`;
  }
}

/**
 * Creates a lightweight JPEG preview Data URL (max 960px longest edge) so album
 * thumbnails render immediately across devices without bloating metadata storage.
 */
export async function createCompressedPreviewDataUrl(
  file: Blob,
  maxDimension = 960,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src || typeof Image === 'undefined') {
        resolve(src);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(src);
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(src);
        }
      };
      img.onerror = () => resolve(src);
      img.src = src;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}
