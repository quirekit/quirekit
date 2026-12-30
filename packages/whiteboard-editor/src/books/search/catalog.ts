import { correctSearchHit, findBookMatches, type BookSearchIndex, type WhiteboardBookEntry } from "@quirekit/whiteboard";
import type { FileQuestion, FilesHost } from "../types";
import { scanBook } from "./scan";
import type { LibraryConnection, ReadingAction, ReadingStatus, SearchDisplay, SearchResult } from "./types";

/** @param connection - Browser storage. @param host - Account and authorized services.
 * @param lifetime - Revoked on logout and on dismissal. @param notify - File view refreshed by background work.
 * @returns Local search, authorization and recovery for one mounted library. */
export function createFinder(
  connection: Promise<LibraryConnection>,
  host: FilesHost,
  lifetime: AbortSignal,
  notify: (view: SearchDisplay) => void
) {
  const { owner, options } = host;
  const indexes = new Map<string, BookSearchIndex>(),
    status = new Map<string, ReadingStatus>(),
    jobs = new Map<string, AbortController>();
  let entries: readonly WhiteboardBookEntry[] = [],
    query = "",
    limit = 30;
  const channel =
    typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel("quirekit.library.search:" + options.namespace);
  lifetime.addEventListener("abort", () => channel?.close(), { once: true });

  /** Recompute visible hits from the current catalog only, without opening pages. */
  function show(): void {
    if (lifetime.aborted) return;
    const hits: SearchResult[] = [];
    if (query.trim())
      for (const entry of entries) {
        const index = indexes.get(entry.id);
        if (index) hits.push(...findBookMatches(entry, index, query, limit - hits.length + 1).map((hit) => ({ ...hit, entry })));
        if (hits.length > limit) break;
      }
    notify({ hits: hits.slice(0, limit), more: hits.length > limit, status: new Map(status), available: !!options.search?.read });
  }
  /** @param id - Stop the job that observed an earlier revision. */
  function cancel(id: string): void {
    jobs.get(id)?.abort();
    jobs.delete(id);
  }
  /** @param entry - Current stable book. */
  function enqueue(entry: WhiteboardBookEntry): void {
    const { id } = entry;
    cancel(id);
    if (entry.draft || lifetime.aborted) {
      status.delete(id);
      indexes.delete(id);
      return;
    }
    const controller = new AbortController(),
      signal = AbortSignal.any([controller.signal, lifetime]);
    jobs.set(id, controller);
    const total = entry.pages.length;
    status.set(id, { mode: indexes.get(id)?.mode ?? "local", phase: "waiting", done: 0, total });
    /** @returns Process at most one edition of a book across same-origin browser windows. */
    const work = async () => {
      const store = await connection;
      signal.throwIfAborted();
      await scanBook({
        entry,
        connection: store,
        owner,
        services: options.search,
        signal,
        publish(index, phase, done) {
          if (signal.aborted) return;
          indexes.set(id, index);
          status.set(id, { mode: index.mode, phase, done, total });
          show();
        }
      });
    };
    // A host reader may settle after cancellation. Free the cross-window lock immediately,
    // while the signal and persisted token still guard every late reply.
    const guarded = async () => {
      signal.throwIfAborted();
      let release!: () => void;
      const cancelled = new Promise<void>((resolve) => {
        release = resolve;
      });
      signal.addEventListener("abort", release, { once: true });
      try {
        await Promise.race([work(), cancelled]);
      } finally {
        signal.removeEventListener("abort", release);
      }
    };
    const locks = owner.defaultView?.navigator.locks;
    const task = locks ? locks.request(JSON.stringify(["quirekit-search", options.namespace, id]), { signal }, guarded) : work();
    void task
      .catch(() => {
        if (!signal.aborted) {
          status.set(id, { mode: indexes.get(id)?.mode ?? "local", phase: "failed", done: status.get(id)?.done ?? 0, total });
          show();
        }
      })
      .finally(() => {
        if (jobs.get(id) === controller) jobs.delete(id);
      });
  }
  /** @param rows - Fresh directory, excluding any removed or foreign file. */
  function list(rows: readonly WhiteboardBookEntry[]): void {
    const live = new Set(rows.map((e) => e.id));
    for (const id of status.keys())
      if (!live.has(id)) {
        cancel(id);
        status.delete(id);
        indexes.delete(id);
      }
    const previous = new Map(entries.map((e) => [e.id, e.revision]));
    entries = rows;
    for (const row of rows) if (!jobs.has(row.id) || previous.get(row.id) !== row.revision) enqueue(row);
    show();
  }
  owner.defaultView?.addEventListener(
    "online",
    () => {
      for (const e of entries) if (status.get(e.id)?.phase === "offline") enqueue(e);
    },
    { signal: lifetime }
  );
  channel?.addEventListener(
    "message",
    (event) => {
      const entry = entries.find((e) => e.id === event.data);
      if (entry) {
        indexes.delete(entry.id);
        enqueue(entry);
        show();
      }
    },
    { signal: lifetime }
  );

  /** @param question - Confirmed action and the original target row. @param text - Optional correction.
   * @returns Resolves only after the local policy or revision has committed. */
  async function apply(question: FileQuestion, text: string): Promise<void> {
    const { action, entry, hit } = question;
    if (!entry || !isReadingAction(action) || (action === "correct" && !hit)) throw Error("search-conflict");
    const authorize = action === "authorize" || action === "resume";
    if (authorize && !options.search?.read) throw Error("search-conflict");
    const { id } = entry;
    cancel(id);
    const { search } = await connection;
    lifetime.throwIfAborted();
    if (action !== "retry") {
      const current = action === "clear" ? await search.clear(entry) : await search.read(entry);
      lifetime.throwIfAborted();
      let next = current;
      if (authorize) next = { ...current, mode: "auto" };
      if (action === "pause") next = { ...current, mode: "paused" };
      if (action === "correct" && hit) next = correctSearchHit(current, hit, text);
      const saved = action === "clear" ? current : await search.save(entry, next);
      lifetime.throwIfAborted();
      indexes.set(id, saved);
      channel?.postMessage(id);
    }
    enqueue(entry);
    show();
  }
  /** @param hit - User-selected result. @returns The same row after verifying both file and index revisions. */
  async function verify(hit: SearchResult): Promise<void> {
    const index = await (await connection).search.read(hit.entry);
    lifetime.throwIfAborted();
    if (
      index.token !== hit.token ||
      !index.pages.some((p) => p.id === hit.page && p.stamp === hit.stamp && p.rows[hit.row]?.text === hit.text)
    )
      throw Error("search-conflict");
  }
  return {
    list,
    apply,
    verify,
    saved: (entry: WhiteboardBookEntry) => {
      entries = entries.map((e) => (e.id === entry.id ? entry : e));
      enqueue(entry);
    },
    changed: (id: string) => {
      cancel(id);
      channel?.postMessage(id);
    },
    filter: (filter: string) => {
      query = filter;
      limit = 30;
      show();
    },
    more: () => {
      limit += 30;
      show();
    }
  };
}

/** @param action - Command from the shared confirmation surface. @returns Whether it belongs to the private search index. */
export function isReadingAction(action: string): action is ReadingAction {
  return ["authorize", "pause", "resume", "clear", "correct", "retry"].includes(action);
}
