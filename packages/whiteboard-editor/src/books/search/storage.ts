import { v4 as uuid } from "uuid";
import type { BookSearchIndex, WhiteboardBookEntry } from "@quirekit/whiteboard";
import type { FileTransaction } from "./types";

export const searchKey = "private-search-v1";

/** @param namespace - Account and workspace. @param tx - Connection bound to current access.
 * @returns Operations pinned to one book revision and one private cache generation. */
export function bookSearchStorage(namespace: string, tx: FileTransaction) {
  /** @param entry - Observed book. @param write - Next version, or null to revoke and clear.
   * @returns Confirmed local index. Stale writers cannot restore previous authorization. */
  async function access(entry: WhiteboardBookEntry, write?: BookSearchIndex | null): Promise<BookSearchIndex> {
    const key = [namespace, entry.id],
      part = [...key, searchKey];
    const result = await tx<BookSearchIndex | undefined>(
      ["heads", "parts"],
      write === undefined ? "readonly" : "readwrite",
      (transaction, set) => {
        const parts = transaction.objectStore("parts"),
          head = transaction.objectStore("heads").get(key);
        const current = parts.get(part);
        current.onsuccess = () => {
          const initial: BookSearchIndex = { id: entry.id, token: "", mode: "local", pages: [] };
          if (!head.result || JSON.parse(head.result).revision !== entry.revision) return;
          const old: BookSearchIndex = current.result ?? initial;
          if (
            write !== null &&
            (old.id !== entry.id ||
              typeof old.token !== "string" ||
              !["local", "auto", "paused"].includes(old.mode) ||
              !Array.isArray(old.pages))
          )
            return;
          if (write === undefined) {
            set(old);
            return;
          }
          if (write && (write.id !== entry.id || write.token !== old.token)) return;
          const next = { ...(write ?? initial), token: uuid() };
          parts.put(next, part);
          set(next);
        };
      }
    );
    if (!result) throw Error("search-conflict");
    return result;
  }
  return {
    read: (entry: WhiteboardBookEntry) => access(entry),
    save: (entry: WhiteboardBookEntry, next: BookSearchIndex) => access(entry, next),
    clear: (entry: WhiteboardBookEntry) => access(entry, null),
    async verify(entry: WhiteboardBookEntry, index: BookSearchIndex) {
      const known = await access(entry);
      if (entry.draft || known.mode !== "auto" || index.id !== known.id || index.mode !== "auto" || known.token !== index.token)
        throw Error("search-revoked");
    }
  };
}
