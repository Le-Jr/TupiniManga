// Cover photos in the browser: IndexedDB, since localStorage is too small.
let opening: Promise<IDBDatabase> | undefined;
function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    // First name of the app; renaming it would lose saved photos.
    const req = indexedDB.open("changing-library", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("covers");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return opening;
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction("covers", mode).objectStore("covers"));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCoverBytes(id: string, bytes: Uint8Array): Promise<void> {
  await run("readwrite", (s) => s.put(bytes, id));
}
export async function readCoverBytes(id: string): Promise<Uint8Array | undefined> {
  return run<Uint8Array | undefined>("readonly", (s) => s.get(id));
}
export async function coverFileUri(id: string): Promise<string | undefined> {
  const bytes = await readCoverBytes(id);
  return bytes && URL.createObjectURL(new Blob([bytes as BlobPart], { type: "image/jpeg" }));
}
export async function clearCoverFiles(): Promise<void> {
  await run("readwrite", (s) => s.clear());
}
export async function bytesFromUri(uri: string): Promise<Uint8Array> {
  return new Uint8Array(await (await fetch(uri)).arrayBuffer());
}
