import { WhiteboardLibrary, type WhiteboardBookStore } from "@quirekit/whiteboard";
import { bookSearchStorage, searchKey } from "./search/storage";
import { v4 as uuid } from "uuid";

const database = "quirekit.whiteboard.library.v1";

/** @param namespace - Trusted host identity, never derived from an imported file.
 * @param access - Abort at sign-out to stop outstanding writes.
 * @returns One browser workspace with a shared account-scoped driver and explicit release. */
export async function openWhiteboardLibrary(namespace: string, access?: AbortSignal) {
  if (!namespace.trim()) throw new Error("Missing whiteboard workspace");
  access?.throwIfAborted();
  const local = new AbortController();
  const signal = access ? AbortSignal.any([local.signal, access]) : local.signal;
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("heads");
      request.result.createObjectStore("parts");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  if (signal.aborted) {
    db.close();
    signal.throwIfAborted();
  }
  db.onversionchange = () => local.abort();
  signal.addEventListener("abort", () => db.close(), { once: true });

  /** @param names - Required stores. @param mode - Read or atomic publication.
   * @param enqueue - Schedule work and retain its result until the transaction is durable.
   * @returns The completed value. A successful put request alone cannot confirm a save. */
  function transaction<T>(
    names: string[],
    mode: IDBTransactionMode,
    enqueue: (tx: IDBTransaction, set: (value: T) => void) => void
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      signal.throwIfAborted();
      const tx = db.transaction(names, mode, mode === "readwrite" ? { durability: "strict" } : {});
      let value: T;
      const abort = () => {
        try {
          tx.abort();
        } catch {
          /* Already committed. */
        }
      };
      signal.addEventListener("abort", abort, { once: true });
      tx.onabort = () => {
        signal.removeEventListener("abort", abort);
        reject(tx.error ?? new DOMException("Library closed", "AbortError"));
      };
      tx.oncomplete = () => {
        signal.removeEventListener("abort", abort);
        if (signal.aborted) reject(signal.reason);
        else resolve(value);
      };
      try {
        enqueue(tx, (result) => {
          value = result;
        });
      } catch (error) {
        abort();
        reject(error);
      }
    });
  }
  const driver: WhiteboardBookStore = {
    allocate: uuid,
    ids() {
      return transaction<string[]>(["heads"], "readonly", (tx, set) => {
        const keys = tx.objectStore("heads").getAllKeys(IDBKeyRange.bound([namespace], [namespace, []]));
        keys.onsuccess = () => set(keys.result.map((key) => String((key as string[])[1])));
      });
    },
    get(id, key) {
      const target = key ? "parts" : "heads";
      return transaction<string | undefined>([target], "readonly", (tx, set) => {
        const get = tx.objectStore(target).get(key ? [namespace, id, key] : [namespace, id]);
        get.onsuccess = () => set(get.result);
      });
    },
    commit({ id, expected, head, put, drop }) {
      return transaction<boolean>(["heads", "parts"], "readwrite", (tx, set) => {
        const heads = tx.objectStore("heads"),
          parts = tx.objectStore("parts");
        const path = [namespace, id],
          check = heads.get(path);
        check.onsuccess = () => {
          if (check.result !== expected) {
            set(false);
            return;
          }
          for (const [key, raw] of put) parts.add(raw, [...path, key]);
          for (const key of drop) parts.delete([...path, key]);
          if (head === undefined) {
            heads.delete(path);
            parts.delete([...path, searchKey]);
          } else heads.put(head, path);
          set(true);
        };
      });
    }
  };
  return {
    library: new WhiteboardLibrary(driver, signal),
    driver,
    search: bookSearchStorage(namespace, transaction),
    close: () => local.abort()
  };
}
