import { migrateRunData, Run } from '../engine';

const DB_NAME = 'ketua_rt_simulator_db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const ACTIVE_KEY = 'active_run';
const LS_FALLBACK_KEY = 'ketua_rt_simulator_active_run';

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveRun(run: Run): Promise<'indexeddb' | 'localstorage'> {
  const serialized = JSON.stringify(run);
  if (hasIndexedDB()) {
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(serialized, ACTIVE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return 'indexeddb';
    } catch {
      // Fallback ke localStorage jika IndexedDB gagal (mis. mode privat)
    }
  }

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(LS_FALLBACK_KEY, serialized);
  }
  return 'localstorage';
}

export async function loadRun(): Promise<Run | null> {
  let rawJson: string | null = null;

  if (hasIndexedDB()) {
    try {
      const db = await openDB();
      rawJson = await new Promise<string | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(ACTIVE_KEY);
        req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
        req.onerror = () => reject(req.error);
      });
      db.close();
    } catch {
      rawJson = null;
    }
  }

  if (!rawJson && typeof localStorage !== 'undefined') {
    rawJson = localStorage.getItem(LS_FALLBACK_KEY);
  }

  if (!rawJson) return null;

  try {
    const parsed = JSON.parse(rawJson);
    return migrateRunData(parsed);
  } catch {
    return null;
  }
}

export async function clearSavedRun(): Promise<void> {
  if (hasIndexedDB()) {
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(ACTIVE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      // abaikan
    }
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(LS_FALLBACK_KEY);
  }
}

export function exportRunToJson(run: Run): string {
  return JSON.stringify(run, null, 2);
}

export function importRunFromJson(jsonText: string): Run {
  const parsed = JSON.parse(jsonText);
  return migrateRunData(parsed);
}
