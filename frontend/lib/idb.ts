// A very small IndexedDB helper (no library needed).
// Database "pco" has two stores:
//   history  scan results kept on this phone (key: id)
//   pack     the offline medicine list ("meta" and "data")

const DB_NAME = "pco";
const DB_VERSION = 1;
export type StoreName = "history" | "pack";

let dbPromise: Promise<IDBDatabase> | null = null;

export function idbAvailable() {
  return typeof indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  if (!idbAvailable()) return Promise.reject(new Error("This browser cannot store data offline."));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("history")) db.createObjectStore("history", { keyPath: "id" });
        if (!db.objectStoreNames.contains("pack")) db.createObjectStore("pack");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error ?? new Error("Could not open the phone storage."));
      };
    });
  }
  return dbPromise;
}

function run<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        tx.oncomplete = () => resolve((req ? req.result : undefined) as T);
        tx.onerror = () => reject(tx.error ?? new Error("Phone storage error."));
        tx.onabort = () => reject(tx.error ?? new Error("Phone storage is full or blocked."));
      }),
  );
}

export const idbGet = <T>(store: StoreName, key: IDBValidKey) => run<T | undefined>(store, "readonly", (s) => s.get(key));
export const idbGetAll = <T>(store: StoreName) => run<T[]>(store, "readonly", (s) => s.getAll());
export const idbPut = (store: StoreName, value: unknown, key?: IDBValidKey) =>
  run<IDBValidKey>(store, "readwrite", (s) => (key === undefined ? s.put(value) : s.put(value, key)));
export const idbDelete = (store: StoreName, key: IDBValidKey) => run<void>(store, "readwrite", (s) => s.delete(key));
export const idbClear = (store: StoreName) => run<void>(store, "readwrite", (s) => s.clear());
