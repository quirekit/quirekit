import type { DraftBase, DraftChange, DraftKey, DraftStore, StoredBranch } from "./types";

const LOGS = "logs", CHANGES = "changes", BRANCHES = "branches";

/**
 * Draft storage in the browser's IndexedDB (proposal 7). A write counts only
 * once its transaction completes, so the saved watermark never runs ahead of
 * durable storage. Logs and branches are separate stores: compacting or
 * clearing a log never touches a branch.
 */
export class IndexedDbDraftStore implements DraftStore {
  private database: Promise<IDBDatabase> | null = null;

  /** @param name - Database name; one per host application. @param factory - IndexedDB factory; the page's by default. */
  constructor(private readonly name = "quirekit-linear-drafts", private readonly factory: IDBFactory = indexedDB) {}

  /** @param key - Draft. @param base - New base. @returns Completion once committed. */
  writeBase(key: DraftKey, base: DraftBase): Promise<void> {
    return this.write([LOGS, CHANGES], (stores) => {
      stores[LOGS]!.put({ document: key.document, client: key.client, base });
      stores[CHANGES]!.delete(IDBKeyRange.bound([key.document, key.client, 0], [key.document, key.client, base.through], false, true));
    });
  }

  /** @param key - Draft. @param changes - New changes. @returns Completion once committed. */
  appendChanges(key: DraftKey, changes: readonly DraftChange[]): Promise<void> {
    return this.write([CHANGES], (stores) => {
      for (const change of changes) stores[CHANGES]!.put({ document: key.document, client: key.client, ...change });
    });
  }

  /** @param key - Draft. @returns Base and changes, or null. */
  async readLog(key: DraftKey): Promise<{ readonly base: DraftBase; readonly changes: readonly DraftChange[] } | null> {
    const database = await this.open();
    const transaction = database.transaction([LOGS, CHANGES], "readonly");
    const log = await request<{ base: DraftBase } | undefined>(transaction.objectStore(LOGS).get([key.document, key.client]));
    if (log === undefined) return null;
    const rows = await request<(DraftChange & DraftKey)[]>(transaction.objectStore(CHANGES).getAll(IDBKeyRange.bound([key.document, key.client, log.base.through], [key.document, key.client, Number.MAX_SAFE_INTEGER])));
    return { base: log.base, changes: rows.map(({ index, source, steps }) => ({ index, source, steps })) };
  }

  /** @param key - Draft. @returns Completion once committed. */
  clearLog(key: DraftKey): Promise<void> {
    return this.write([LOGS, CHANGES], (stores) => {
      stores[LOGS]!.delete([key.document, key.client]);
      stores[CHANGES]!.delete(IDBKeyRange.bound([key.document, key.client, 0], [key.document, key.client, Number.MAX_SAFE_INTEGER]));
    });
  }

  /** @param branch - Branch. @returns Completion once committed. */
  saveBranch(branch: StoredBranch): Promise<void> {
    return this.write([BRANCHES], (stores) => { stores[BRANCHES]!.put(branch); });
  }

  /** @param document - Document. @returns Branches, oldest first. */
  async listBranches(document: string): Promise<readonly StoredBranch[]> {
    const database = await this.open();
    const rows = await request<StoredBranch[]>(database.transaction(BRANCHES, "readonly").objectStore(BRANCHES).index("document").getAll(document));
    return rows.sort((a, b) => a.at - b.at);
  }

  /** @param id - Branch. @returns Completion once committed. */
  deleteBranch(id: string): Promise<void> {
    return this.write([BRANCHES], (stores) => { stores[BRANCHES]!.delete(id); });
  }

  /** @param document - Document. @returns Active logs of it. */
  async listLogs(document: string): Promise<readonly DraftKey[]> {
    const database = await this.open();
    const rows = await request<DraftKey[]>(database.transaction(LOGS, "readonly").objectStore(LOGS).getAll(IDBKeyRange.bound([document, ""], [document, "￿"])));
    return rows.map(({ document: doc, client }) => ({ document: doc, client }));
  }

  /** @returns The database, created on first use. */
  private open(): Promise<IDBDatabase> {
    this.database ??= new Promise((resolve, reject) => {
      const opening = this.factory.open(this.name, 1);
      opening.onupgradeneeded = () => {
        const database = opening.result;
        database.createObjectStore(LOGS, { keyPath: ["document", "client"] });
        database.createObjectStore(CHANGES, { keyPath: ["document", "client", "index"] });
        database.createObjectStore(BRANCHES, { keyPath: "id" }).createIndex("document", "document");
      };
      opening.onsuccess = () => resolve(opening.result);
      opening.onerror = () => reject(opening.error ?? new Error("IndexedDB open failed"));
    });
    return this.database;
  }

  /**
   * @param names - Object stores the write touches.
   * @param apply - Queues the requests.
   * @returns Completion once the transaction committed.
   */
  private async write(names: readonly string[], apply: (stores: Record<string, IDBObjectStore>) => void): Promise<void> {
    const database = await this.open();
    const transaction = database.transaction([...names], "readwrite", { durability: "strict" });
    apply(Object.fromEntries(names.map((name) => [name, transaction.objectStore(name)])));
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB write failed"));
      transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB write aborted"));
    });
  }
}

/** @param pending - IndexedDB request. @returns Its result. */
function request<T>(pending: IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    pending.onsuccess = () => resolve(pending.result as T);
    pending.onerror = () => reject(pending.error ?? new Error("IndexedDB request failed"));
  });
}
