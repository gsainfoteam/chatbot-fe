import type { ChatImageAttachment } from "./imageAttachments";

const DATABASE_NAME = "gist-chatbot-images";
const STORE_NAME = "images";
const DELETION_QUEUE_KEY = "gist-chatbot:pending-image-deletions";

export interface StoredChatImage {
  id: string;
  threadId: string;
  name: string;
  blob: Blob;
  createdAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
      store.createIndex("threadId", "threadId");
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Image database upgrade is blocked"));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

/** Resolve only after commit, not after an individual request succeeds. */
async function transact<T>(
  mode: IDBTransactionMode,
  execute: (store: IDBObjectStore, result: (value: T) => void) => void,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, mode);
      let result: T;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error ?? new Error("Image transaction aborted"));
      transaction.onerror = () => reject(transaction.error ?? new Error("Image transaction failed"));
      try {
        execute(transaction.objectStore(STORE_NAME), (value) => { result = value; });
      } catch (error) {
        transaction.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}

// A delete requested while a save is opening the DB must run after that save.
let pendingWrite: Promise<void> = Promise.resolve();
function enqueueWrite(operation: () => Promise<void>): Promise<void> {
  const next = pendingWrite.then(operation);
  pendingWrite = next.catch(() => {});
  return next;
}

export function saveChatImages(threadId: string, images: ChatImageAttachment[]): Promise<void> {
  if (!images.length) return Promise.resolve();
  return enqueueWrite(() => transact<void>("readwrite", (store) => {
    for (const image of images) {
      const record: StoredChatImage = {
        id: image.id,
        threadId,
        name: image.name,
        blob: image.file,
        createdAt: Date.now(),
      };
      store.put(record);
    }
  }));
}

export function loadChatImages(threadId: string): Promise<StoredChatImage[]> {
  return transact<StoredChatImage[]>("readonly", (store, result) => {
    const request = store.index("threadId").getAll(threadId);
    request.onsuccess = () => result(request.result);
  });
}

function pendingDeletions(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(DELETION_QUEUE_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function rememberDeletion(threadId: string, pending: boolean): void {
  try {
    const ids = new Set(pendingDeletions());
    if (pending) ids.add(threadId);
    else ids.delete(threadId);
    if (ids.size) localStorage.setItem(DELETION_QUEUE_KEY, JSON.stringify([...ids]));
    else localStorage.removeItem(DELETION_QUEUE_KEY);
  } catch (error) {
    console.error("Failed to persist image cleanup queue:", error);
  }
}

export function deleteChatImages(threadId: string): Promise<void> {
  // Retain this job across reloads if the tab closes or IndexedDB is unavailable.
  rememberDeletion(threadId, true);
  return enqueueWrite(async () => {
    await transact<void>("readwrite", (store) => {
      const request = store.index("threadId").openKeyCursor(IDBKeyRange.only(threadId));
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        store.delete(cursor.primaryKey);
        cursor.continue();
      };
    });
    rememberDeletion(threadId, false);
  });
}

export function resumeImageDeletions(): void {
  for (const threadId of pendingDeletions()) {
    void deleteChatImages(threadId).catch((error) => {
      console.error("Failed to delete stored chat images:", error);
    });
  }
}
