import type { QuireAiConversationDatabase } from "./database";

/** @returns A request runner over in-memory object stores, keyed like the browser database's stores. */
export function createMemoryConversationDatabase(): QuireAiConversationDatabase {
  const stores = new Map<string, Map<string, Record<string, unknown>>>([["conversations", new Map()], ["session-files", new Map()]]);
  const keys: Record<string, string> = { conversations: "id", "session-files": "path" };
  /** @param result - Value the request yields. @returns A finished request. */
  const done = <T>(result: T) => ({ result }) as unknown as IDBRequest<T>;
  return {
    async run(name, _mode, issue) {
      const rows = stores.get(name)!;
      // Rows are cloned in and out, as structured cloning does.
      const clone = <T>(value: T): T => structuredClone(value);
      const store = {
        get: (key: string) => done(clone(rows.get(key))),
        getAll: () => done([...rows.values()].map(clone)),
        put: (value: Record<string, unknown>) => { rows.set(String(value[keys[name]!]), clone(value)); return done(undefined); },
        delete: (key: string) => { rows.delete(key); return done(undefined); },
        index: (field: string) => ({ getAll: (value: unknown) => done([...rows.values()].filter(row => row[field] === value).map(clone)) })
      } as unknown as IDBObjectStore;
      const pending = issue(store);
      return typeof pending === "function" ? pending() : pending.result;
    }
  };
}
