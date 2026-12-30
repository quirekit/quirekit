import { readWhiteboardBook, encodeWhiteboardBook } from "./archive";
import { describe, directory, key, reachable } from "./catalog";
import { header, requireBook } from "./check";
import { loadPage, stagePage } from "./pages";
import type {
  BookInput,
  BookVersion,
  Head,
  Leaf,
  WhiteboardBook,
  WhiteboardBookEdit,
  WhiteboardBookEntry,
  WhiteboardBookStore,
  BookAccess,
  BookPage,
  PagedBook
} from "./types";

/** Per-workspace paged storage. Instances never infer document identity from a title. */
export class WhiteboardLibrary {
  /** @param store - Account-scoped atomic driver. @param access - One-way host authorization lifetime. */
  constructor(private readonly store: WhiteboardBookStore, private readonly access?: BookAccess) {}

  /** @param entry - Local identifier or a checked snapshot. @returns Original bytes for the later atomic comparison. */
  private async read(entry: string | WhiteboardBookEntry) {
    this.access?.throwIfAborted();
    const id = typeof entry === "string" ? entry : entry.id;
    key(id);
    const raw = await this.store.get(id);
    this.access?.throwIfAborted();
    requireBook(raw !== undefined, "missing");
    const head = directory(raw, id);
    requireBook(typeof entry === "string" || entry.revision === head.revision, "conflict");
    return { raw, head };
  }

  /** @param id - Local book ID. @returns Current directory without loading a page. */
  async open(id: string): Promise<WhiteboardBookEntry> {
    return describe((await this.read(id)).head);
  }

  /** @param failed - Report one broken or externally removed file without hiding unrelated books.
   * @returns Directory rows in most recently saved order. */
  async list(failed?: (id: string) => void): Promise<WhiteboardBookEntry[]> {
    this.access?.throwIfAborted();
    const entries: WhiteboardBookEntry[] = [];
    for (const id of await this.store.ids()) {
      try {
        entries.push(await this.open(id));
      } catch {
        this.access?.throwIfAborted();
        failed?.(id);
      }
    }
    this.access?.throwIfAborted();
    return entries.sort((a, b) => b.updated - a.updated || a.id.localeCompare(b.id));
  }

  /** @param entry - Open version. @param version - Saved, pending or fallback content.
   * @returns Demand-loaded edition pinned to the directory at its opening. */
  async source(entry: WhiteboardBookEntry, version: BookVersion = "current"): Promise<PagedBook> {
    const state = (await this.read(entry)).head[version];
    requireBook(state, "missing");
    const { pages, ...meta } = state;
    return {
      ...meta,
      count: pages.length,
      load: async (index) => {
        this.access?.throwIfAborted();
        const leaf = pages[index];
        requireBook(leaf, "missing");
        const page = await loadPage(this.store, entry.id, leaf);
        this.access?.throwIfAborted();
        return page;
      }
    };
  }

  /** @param entry - Open version. @param index - Zero-based page. @param version - Required edition.
   * @returns One page with a complete resource table. */
  async page(entry: WhiteboardBookEntry, index: number, version?: BookVersion): Promise<BookPage> {
    return (await this.source(entry, version)).load(index);
  }

  /** @param next - Post-commit directory. @param put - New immutable data.
   * @param expected - Exact prior directory. @returns Accepted revision after the driver's atomic commit. */
  private async publish(next: Head, put: Map<string, string>, expected?: string): Promise<WhiteboardBookEntry> {
    this.access?.throwIfAborted();
    const id = next.id;
    const prior = expected ? directory(expected, id) : undefined;
    const head = JSON.stringify({
      ...next,
      revision: this.store.allocate(),
      updated: Math.max(Date.now(), (prior?.updated ?? 0) + 1)
    });
    const verified = directory(head, id);
    const keep = reachable(verified);
    const drop = [...reachable(prior)].filter((k) => !keep.has(k));
    requireBook(await this.store.commit({ id, expected, head, put, drop }), "conflict");
    this.access?.throwIfAborted();
    return describe(verified);
  }

  /** @param input - New, migrated or streamed book. @returns Fresh independent local identity. */
  async create(input: WhiteboardBook | PagedBook | BookInput): Promise<WhiteboardBookEntry> {
    this.access?.throwIfAborted();
    const id = this.store.allocate(),
      put = new Map<string, string>(),
      pages: Leaf[] = [];
    const accept = async (page: BookPage) => {
      this.access?.throwIfAborted();
      pages.push(await stagePage(this.store, id, put, page));
    };
    let info;
    if ("pages" in input) {
      header({ ...input, count: input.pages.length });
      for (const page of input.pages) await accept(page);
      info = input;
    } else if ("load" in input) {
      header(input);
      for (let i = 0; i < input.count; i++) await accept(await input.load(i));
      info = input;
    } else info = await readWhiteboardBook(input, accept);
    const { title, collection } = info;
    return this.publish(
      { version: 1, id, revision: "", updated: 0, current: { title, pages, ...(collection ? { collection } : {}) } },
      put
    );
  }

  /** @param entry - Revision before the edit. @param edit - Smallest change.
   * @param draft - Preserve the last confirmed content. @returns Updated catalog row. */
  async save(entry: WhiteboardBookEntry, edit: WhiteboardBookEdit, draft = false): Promise<WhiteboardBookEntry> {
    const { head, raw } = await this.read(entry);
    requireBook(!head.draft || draft, "draft");
    const state = head.draft ?? head.current,
      pages = [...state.pages],
      put = new Map<string, string>();
    if (edit.page) {
      const i = pages.findIndex((p) => p.info.id === edit.page!.id);
      const old = pages[i];
      requireBook(old, "missing");
      pages[i] = await stagePage(this.store, entry.id, put, { info: old.info, scene: edit.page.scene }, old);
    }
    if (edit.append) pages.push(await stagePage(this.store, entry.id, put, edit.append));
    if (edit.rename) {
      const index = pages.findIndex((p) => p.info.id === edit.rename!.id);
      const leaf = pages[index];
      requireBook(leaf, "missing");
      pages[index] = { ...leaf, info: { ...leaf.info, title: edit.rename.title } };
    }
    const next = { ...state, title: edit.title ?? state.title, pages };
    if (draft) head.draft = next;
    else {
      head.previous = head.current;
      head.current = next;
    }
    return this.publish(head, put, raw);
  }

  /** @param entry - Last durable one-page draft created during editing.
   * @param pageId - Page explicitly saved in this session.
   * @returns Promoted revision after checking the single changed page. Recovery uses restore instead. */
  async confirmPage(entry: WhiteboardBookEntry, pageId: string): Promise<WhiteboardBookEntry> {
    const { head, raw } = await this.read(entry);
    const { current, draft } = head;
    const i = current.pages.findIndex((p) => p.info.id === pageId);
    const leaf = draft?.pages[i];
    requireBook(draft && leaf && leaf.info.id === pageId, "missing");
    const pages = [...current.pages];
    pages[i] = leaf;
    requireBook(JSON.stringify({ ...current, pages }) === JSON.stringify(draft), "draft");
    await loadPage(this.store, entry.id, leaf);
    head.previous = current;
    head.current = draft;
    delete head.draft;
    return this.publish(head, new Map(), raw);
  }

  /** @param entry - Revision confirmed by the user. @param choice - Edition to restore or explicit draft discard.
   * @returns Recovered content. Validate every referred record before replacing any directory. */
  async restore(entry: WhiteboardBookEntry, choice: "draft" | "previous" | "discard"): Promise<WhiteboardBookEntry> {
    const { head, raw } = await this.read(entry);
    if (choice === "discard") requireBook(head.draft, "missing");
    else {
      requireBook(choice === "draft" || !head.draft, "draft");
      const target = head[choice];
      requireBook(target, "missing");
      for (const page of target.pages) {
        this.access?.throwIfAborted();
        await loadPage(this.store, entry.id, page);
      }
      head.previous = head.current;
      head.current = target;
    }
    delete head.draft;
    return this.publish(head, new Map(), raw);
  }

  /** @param entry - Original revision. @param title - Independent name. @returns A new file without private data. */
  async copy(entry: WhiteboardBookEntry, title: string): Promise<WhiteboardBookEntry> {
    return this.create({ ...(await this.source(entry)), title });
  }

  /** @param entry - Original revision. @returns An independent validated stream for .qbook transfer. */
  async *export(entry: WhiteboardBookEntry): AsyncGenerator<string> {
    yield* encodeWhiteboardBook(await this.source(entry));
  }

  /** @param entry - Specific file revision confirmed for removal. */
  async remove(entry: WhiteboardBookEntry): Promise<void> {
    const { head, raw } = await this.read(entry);
    this.access?.throwIfAborted();
    requireBook(
      await this.store.commit({ id: entry.id, expected: raw, head: undefined, put: new Map(), drop: [...reachable(head)] }),
      "conflict"
    );
  }
}
