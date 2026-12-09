import type { Attachment } from "./files";

type Saved = { id: string; scope: string; attachment: Attachment };
function openLibrary() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("contabilita-documenti", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("files", { keyPath: "id" }).createIndex("scope", "scope");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Archivio documenti non disponibile."));
  });
}
async function transaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const database = await openLibrary();
  try {
    return await new Promise<T>((resolve, reject) => {
      const current = database.transaction("files", mode);
      const request = action(current.objectStore("files"));
      current.oncomplete = () => resolve(request.result);
      current.onabort = current.onerror = () => reject(new Error("Operazione sull’archivio documenti non riuscita."));
    });
  } finally { database.close(); }
}
const identifier = (scope: string, id: string) => scope + ":" + id;
export async function listDocuments(scope: string) {
  const values: Saved[] = await transaction("readonly", (store) => store.index("scope").getAll(scope));
  return values.map((value) => value.attachment);
}
export function archiveDocument(scope: string, attachment: Attachment) {
  return transaction("readwrite", (store) => store.put({ id: identifier(scope, attachment.id), scope, attachment }));
}
export async function archiveDocuments(scope: string, files: Attachment[]) {
  if (!files.length) return;
  await transaction("readwrite", (store) => files.map((attachment) => store.put({ id: identifier(scope, attachment.id), scope, attachment })).at(-1)!);
}
export function removeDocument(scope: string, id: string) {
  return transaction("readwrite", (store) => store.delete(identifier(scope, id)));
}
export function clearDocuments() {
  return transaction("readwrite", (store) => store.clear());
}
