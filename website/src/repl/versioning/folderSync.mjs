// File System Access API — persist chosen folder handle in IndexedDB
// so the user only picks the folder once per browser profile.

const DB_NAME = 'strudel-fs';
const DB_VERSION = 1;
const STORE = 'handles';
const HANDLE_KEY = 'patternFolder';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveHandle(handle) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(handle, HANDLE_KEY);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function loadHandle() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(HANDLE_KEY);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function clearHandle() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(HANDLE_KEY);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

export function isSupported() {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

/** Ask user to pick a folder (one-time). Persists handle in IndexedDB. */
export async function pickFolder() {
  const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
  await saveHandle(handle);
  return handle;
}

/** Restore previously picked folder. Returns null if not set or permission denied. */
export async function restoreFolder() {
  const handle = await loadHandle();
  if (!handle) return null;
  // Re-request permission if needed (user may need one click on reload)
  const perm = await handle.queryPermission({ mode: 'readwrite' });
  if (perm === 'granted') return handle;
  const req = await handle.requestPermission({ mode: 'readwrite' });
  if (req === 'granted') return handle;
  return null; // permission denied — will need to re-pick
}

export async function forgetFolder() {
  await clearHandle();
}

/** Write text content to <filename> inside the folder handle. */
export async function writeToFolder(handle, filename, content) {
  const fileHandle = await handle.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

/** Read text content from <filename> inside the folder handle. Returns null if missing. */
export async function readFromFolder(handle, filename) {
  try {
    const fileHandle = await handle.getFileHandle(filename);
    const file = await fileHandle.getFile();
    return await file.text();
  } catch {
    return null;
  }
}

export function folderName(handle) {
  return handle?.name ?? '';
}
