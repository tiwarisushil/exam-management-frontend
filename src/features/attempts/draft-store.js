import { slug } from '../../config/organisation.js';
/**
 * IndexedDB draft for live answers. Survives reload / brief offline periods.
 * Keyed by attemptId; cleared after a successful submit.
 */

const DB_NAME = 'exam-manager-drafts-' + slug;
const DB_VERSION = 2;
const STORE = 'attemptDrafts';
const RETENTION_MS = 7 * 24 * 60 * 60_000;

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      const store = db.objectStoreNames.contains(STORE)
        ? request.transaction.objectStore(STORE)
        : db.createObjectStore(STORE, { keyPath: 'attemptId' });
      if (!store.indexNames.contains('updatedAt')) store.createIndex('updatedAt', 'updatedAt');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
  });
}

async function withStore(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    const request = fn(store);
    tx.oncomplete = () => {
      db.close();
      resolve(request?.result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB transaction failed'));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    };
  });
}

/**
 * @returns {Promise<{
 *   attemptId: string,
 *   answers: Record<string, unknown>,
 *   clientSavedAt: string,
 *   dirtyIds: string[],
 *   flaggedIds?: string[],
 * } | null>}
 */
export async function readDraft(attemptId) {
  try {
    const cutoff = new Date(Date.now() - RETENTION_MS).toISOString();
    const draft = await withStore('readwrite', (store) => {
      const expired = store.index('updatedAt').openKeyCursor(IDBKeyRange.upperBound(cutoff));
      expired.onsuccess = () => {
        const cursor = expired.result;
        if (!cursor) return;
        store.delete(cursor.primaryKey);
        cursor.continue();
      };
      return store.get(attemptId);
    });
    return draft?.updatedAt > cutoff ? draft : null;
  } catch {
    return null;
  }
}

export async function writeDraft(
  attemptId,
  { answers, clientSavedAt, dirtyIds, editedAt, flaggedIds },
) {
  try {
    await withStore('readwrite', (store) => {
      store.put({
        attemptId,
        answers: Object.fromEntries(dirtyIds.map((id) => [id, answers[id]])),
        clientSavedAt,
        dirtyIds: [...dirtyIds],
        editedAt,
        flaggedIds: flaggedIds ? [...flaggedIds] : [],
        updatedAt: new Date().toISOString(),
      });
    });
  } catch {
    // Draft is best-effort; Redis is the live source of truth when online.
  }
}

export async function clearDraft(attemptId) {
  try {
    await withStore('readwrite', (store) => {
      store.delete(attemptId);
    });
  } catch {
    // ignore
  }
}
