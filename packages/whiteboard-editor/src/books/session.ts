import { createWhiteboardDocument, type WhiteboardBookEntry, type WhiteboardLibrary } from "@quirekit/whiteboard";
import type { WhiteboardEditor } from "../board/types";
import { openWhiteboardLibrary } from "./browser";
import { createFinder, isReadingAction } from "./search/catalog";
import type { SearchResult } from "./search/types";
import { PageJournal } from "./journal";
import { bookMessages } from "./messages";
import { applyFileChoice, downloadBook, emptyPage, importBook, recentFiles } from "./transfer";
import type { FileAction, FilesHost, FilesView } from "./types";
import { bindFileAccess, fileFeedback, initialFiles, suggestedName } from "./state";

/** @param host - Lifetime, source and framework event bridge. @returns Operations for one account-bound file view. */
export function createWhiteboardFiles(host: FilesHost) {
  const stop = new AbortController(),
    { options, owner } = host,
    local = owner.defaultView!;
  const signal = options.access ? AbortSignal.any([options.access, stop.signal]) : stop.signal;
  const recent = recentFiles(local, options.namespace),
    t = bookMessages(host.locale);
  let view = initialFiles(),
    journal: PageJournal | undefined,
    generation = 0;
  const store = openWhiteboardLibrary(options.namespace, signal);
  const update = (change: Partial<FilesView>) => {
    if (!signal.aborted) host.changed((view = { ...view, ...change }));
  };
  const finder = createFinder(store, host, signal, (search) => update({ search }));
  let target: SearchResult | undefined;
  const close = bindFileAccess(host, stop, () => journal?.close());

  /** @param op - A single explicit file operation. @param switching - Pause input only for a page transition. @returns Completion or a visible recoverable failure. */
  async function run(op: (db: WhiteboardLibrary) => Promise<void>, switching = true): Promise<void> {
    if (view.busy || signal.aborted) return;
    update({ busy: true, switching, error: "" });
    try {
      const { library } = await store;
      signal.throwIfAborted();
      await op(library);
    } catch (e) {
      update({ error: fileFeedback(host.locale, e, view.status === "failed") });
    } finally {
      update({ busy: false, switching: false });
    }
  }
  /** @param db - Current workspace. @returns Recent rows, preserving search state. */
  async function list(db: WhiteboardLibrary): Promise<void> {
    let unreadable = false;
    const rows = await db.list(() => {
      unreadable = true;
    });
    signal.throwIfAborted();
    journal?.close();
    journal = undefined;
    update({ page: undefined, current: undefined, question: undefined, ready: false, rows: recent.sorted(rows), unreadable });
    finder.list(view.rows);
  }
  /** @param db - Scoped library. @param entry - Confirmed directory. @param index - Desired page.
   * @returns Mounted scene request. Keep the old editor until the next page is known readable. */
  async function open(db: WhiteboardLibrary, entry: WhiteboardBookEntry, index = 0): Promise<void> {
    if (entry.draft) {
      ask("draft", entry);
      return;
    }
    const { scene, info } = await db.page(entry, index);
    signal.throwIfAborted();
    const document = { ...createWhiteboardDocument(entry.id, entry.title.slice(0, 200)), scene };
    const page = { document, info, index, key: entry.id + "/" + ++generation, extensions: options.extensions?.(entry.id) };
    journal?.close();
    journal = new PageJournal(db, entry, info.id, local, (status, current, reason) => {
      if (view.page === page) update({ status, current, error: reason ? fileFeedback(host.locale, reason, true) : "" });
    });
    recent.touch(entry.id);
    update({ page, current: entry, question: undefined, ready: false, status: "saved", expanded: entry.id });
  }
  /** @param action - File command. @param entry - Explicit row if not operating on the current page. */
  function ask(action: FileAction, entry = view.current): void {
    if (action === "pause" || action === "retry") {
      void run(() => finder.apply({ action, entry, name: undefined }, ""));
      return;
    }
    if (action === "open" && entry) {
      void run((db) => open(db, entry));
      return;
    }
    if (action === "export" && entry) {
      void run((db) => downloadBook(db, entry, owner, signal));
      return;
    }
    update({ question: { action, entry, name: suggestedName(host, view, action, entry) }, error: "" });
  }
  /** @param title - User-entered title if required. @returns Result of confirming the selected operation. */
  async function confirm(title = ""): Promise<void> {
    const choice = view.question;
    if (!choice || (choice.name !== undefined && !title.trim())) return;
    const { action, entry } = choice;
    await run(async (db) => {
      const name = title.trim();
      if (isReadingAction(action)) {
        await finder.apply(choice, name);
        update({ question: undefined });
        return;
      }
      const next = await applyFileChoice(db, choice, name, host.source, () => journal!.live());
      if (next) return open(db, next);
      if (entry && action === "remove") {
        finder.changed(entry.id);
        recent.touch(entry.id, true);
      }
      await list(db);
    });
  }
  /** @param target - Save, return to the file list, append or navigate to a zero-based page.
   * @returns Successful save and optional change of page. */
  async function move(target: number | "list" | "add" | "save"): Promise<void> {
    if (!journal) return;
    await run(async (db) => {
      const current = await journal!.save(target !== "save");
      signal.throwIfAborted();
      if (target === "list") return list(db);
      if (target === "save") {
        finder.saved(current);
        return;
      }
      if (target === "add") {
        const next = await db.save(current, { append: emptyPage() });
        journal!.entry = next;
        update({ current: next });
        return open(db, next, next.pages.length - 1);
      }
      if (!current.pages[target]) throw new Error("missing-page");
      if (target !== view.page?.index) await open(db, current, target);
    }, target !== "save");
  }
  /** @param key - Expected mount. @param editor - Single-page workspace. */
  function ready(key: string, editor: WhiteboardEditor): void {
    if (view.page?.key === key) {
      journal?.ready(editor);
      update({ ready: true });
      editor.focus();
      if (target) {
        const { book, page, items } = target;
        target = undefined;
        if (editor.revealSource?.({ documentId: book, pageId: page, items, scope: "selection" }) !== "shown")
          update({ error: t.stale });
      }
      options.onPageReady?.(editor, view.current!.id);
    }
  }
  const cancel = () => {
    update({ question: undefined, error: "" });
  };
  const back = () => {
    if (view.busy) return;
    if (view.question) cancel();
    else if (view.page) void move("list");
    else host.dismiss();
  };
  void run(list);
  return {
    close,
    more: finder.more,
    correct: (hit: SearchResult) => update({ question: { action: "correct", hit, entry: hit.entry, name: hit.text }, error: "" }),
    locate: (hit: SearchResult) =>
      run(async (db) => {
        await finder.verify(hit);
        signal.throwIfAborted();
        try {
          target = hit;
          await open(db, hit.entry, hit.index);
        } catch (e) {
          target = undefined;
          throw e;
        }
      }),
    ready,
    ask,
    confirm,
    move,
    back,
    cancel,
    change: (key: string) => {
      if (view.page?.key === key) journal?.change();
    },
    filter: (filter: string) => {
      update({ filter });
      finder.filter(filter);
    },
    toggle: (id: string) => update({ expanded: view.expanded === id ? "" : id }),
    importFile: (file: File) => run(async (db) => open(db, await importBook(db, file, owner))),
    refresh: () => run(list)
  };
}
