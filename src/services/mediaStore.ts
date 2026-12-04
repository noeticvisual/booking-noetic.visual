const DB_NAME = 'noetic_visual_media_db_v1';
const DB_VERSION = 1;
const STORE_KV = 'kv_store';

const memoryFallback = new Map<string, unknown>();

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readMediaKv<T>(key: string): Promise<T | null> {
  const db = await openMediaDb();
  if (!db) {
    return (memoryFallback.get(key) as T | undefined) ?? null;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readonly');
      const store = tx.objectStore(STORE_KV);
      const req = store.get(key);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as T | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve((memoryFallback.get(key) as T | undefined) ?? null);
      };
    } catch {
      db.close();
      resolve((memoryFallback.get(key) as T | undefined) ?? null);
    }
  });
}

export async function writeMediaKv<T>(key: string, value: T): Promise<void> {
  memoryFallback.set(key, value);
  const db = await openMediaDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      const store = tx.objectStore(STORE_KV);
      store.put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
