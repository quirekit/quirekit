/** Options of the browser conversation storage. */
export interface QuireAiConversationDatabaseOptions {
  /** Database name; default `quirekit-ai-conversations`. */
  readonly database?: string | undefined;
  /** IndexedDB factory; default the page's `indexedDB`. */
  readonly factory?: IDBFactory | undefined;
}

/** Object store of displayed conversations, keyed by id and indexed by document. */
export const conversationStore = "conversations";
/** Object store of the model's session files, keyed by path. */
export const sessionFileStore = "session-files";

/** Runs requests against the conversation database. */
export interface QuireAiConversationDatabase {
  /**
   * @param store - Object store.
   * @param mode - Transaction mode.
   * @param run - Issues the requests; its result is read once the transaction completes.
   * @returns That result.
   */
  run<T>(store: string, mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T> | (() => T)): Promise<T>;
}

/**
 * Opens the conversation database lazily, on its first request.
 * @param options - Database name and factory.
 * @returns Request runner.
 */
export function openQuireAiConversationDatabase(options: QuireAiConversationDatabaseOptions = {}): QuireAiConversationDatabase {
  let opening: Promise<IDBDatabase> | undefined;
  /** @returns The open database, created with its stores on first use. */
  function open(): Promise<IDBDatabase> {
    return opening ??= new Promise<IDBDatabase>((resolve, reject) => {
      const factory = options.factory ?? (typeof indexedDB === "undefined" ? undefined : indexedDB);
      if (factory === undefined) { reject(new Error("IndexedDB is not available in this environment.")); return; }
      const request = factory.open(options.database ?? "quirekit-ai-conversations", 1);
      request.onupgradeneeded = () => {
        const conversations = request.result.createObjectStore(conversationStore, { keyPath: "id" });
        conversations.createIndex("documentKey", "documentKey");
        request.result.createObjectStore(sessionFileStore, { keyPath: "path" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Could not open the conversation database."));
    }).catch(error => { opening = undefined; throw error; });
  }
  return {
    async run(store, mode, issue) {
      const database = await open();
      return new Promise((resolve, reject) => {
        const transaction = database.transaction(store, mode);
        const pending = issue(transaction.objectStore(store));
        transaction.oncomplete = () => resolve(typeof pending === "function" ? pending() : pending.result);
        transaction.onerror = () => reject(transaction.error ?? new Error("The conversation database request failed."));
        transaction.onabort = () => reject(transaction.error ?? new Error("The conversation database request was aborted."));
      });
    }
  };
}
