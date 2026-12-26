/**
 * Merkt sich genau ein Projekt im Browser. Der Speicher gilt für die ganze Domain,
 * deshalb der eindeutige Datenbankname. Er ist kein Archiv: Der Browser darf ihn löschen.
 */
const DB_NAME = 'umzugs-check';
const STORE = 'projects';
const KEY = 'current';

/** @returns {Promise<IDBDatabase>} */
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * @template T
 * @param {IDBTransactionMode} mode @param {(store: IDBObjectStore) => IDBRequest<T>} action
 * @returns {Promise<T>} Erfüllt erst, wenn der Browser die Änderung wirklich übernommen hat.
 */
async function run(mode, action) {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

/** @returns {Promise<unknown>} Ungeprüfte Daten oder undefined. */
export const readStored = () => run('readonly', (store) => store.get(KEY));

/** @param {import('./contract.js').Project | null} project null löscht den gespeicherten Stand. */
export async function writeStored(project) {
  await run('readwrite', (store) => /** @type {IDBRequest<unknown>} */ (
    project ? store.put(project, KEY) : store.delete(KEY)));
}
