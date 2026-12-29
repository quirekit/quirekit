import type { EditorFontCatalogState, EditorFontProvider, EditorFontRecord } from "./types";

const pageSize = 24;

/** @param family - A source-scoped record. @returns Stable provider identity with legacy name fallback. */
export function editorFontKey(family: EditorFontRecord): string {
  const id = family.familyId?.trim() || family.family.trim().toLocaleLowerCase("en-US");
  return `${family.sourceId}\u0000${id}`;
}

/** @param state - Committed query. @param families - Current host-supplied rows. @returns One visible page and matching bounds. */
export function resolveEditorFontPage<F extends EditorFontRecord>(state: EditorFontCatalogState<F>, families: readonly F[]) {
  const term = state.query.toLocaleLowerCase();
  const rows = state.remote ? state.results : families.filter(font =>
    [font.family, font.displayName, font.category, font.sourceLabel].some(value => value?.toLocaleLowerCase().includes(term))
    && (!state.subsets.length || font.subsets?.some(token => state.subsets.includes(token)))
  );
  const total = state.paged ? state.total : rows.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(pages, state.page);
  const visible = state.paged ? rows : rows.slice((page - 1) * pageSize, page * pageSize);
  return { total, page, pages, visible };
}

/**
 * The host owns fonts and settings. The catalog owns one submitted query, its cursor chain
 * and the visible result snapshot, so a late response cannot replace another source.
 * @returns Framework-neutral subscription, search and pagination methods.
 */
export function createEditorFontCatalog<F>() {
  const initial: EditorFontCatalogState<F> = {
    query: "", subsets: [], searched: false, pending: false, error: "", page: 1,
    remote: false, paged: false, results: [], total: 0, exact: true
  };
  let state = initial;
  let revision = 0;
  let provider: EditorFontProvider<F> | undefined;
  let source: string | undefined;
  const cache = new Map<number, readonly F[]>();
  const cursors = new Map<number, string>();
  const subscribers = new Set<() => void>();

  /** @param listener - Change observer. @returns Stop observing this catalog. */
  function subscribe(listener: () => void) {
    subscribers.add(listener);
    return () => { subscribers.delete(listener); };
  }

  /** @param patch - Fields changed by this operation. */
  function update(patch: Partial<EditorFontCatalogState<F>>): void {
    state = { ...state, ...patch };
    for (const listener of subscribers) listener();
  }

  /** Invalidate outstanding work without clearing settled results when a host is hidden. */
  function invalidate(): void {
    revision++;
    if (state.pending) update({ pending: false, searched: false });
  }

  /** Forget cursors and provider references when changing sources. */
  function reset(): void {
    revision++;
    cache.clear();
    cursors.clear();
    provider = undefined;
    source = undefined;
    update(initial);
  }

  /** @param library - Mounted host. @param id - Provider, absent for local rows. @param query - Search text. @param subsets - Script filter. */
  async function search(library: EditorFontProvider<F> | undefined, id: string | undefined, query: string, subsets: readonly string[] = []): Promise<void> {
    reset();
    provider = library;
    source = id;
    const remote = !!library && id !== undefined;
    update({ query: query.trim(), subsets: [...subsets], searched: true, remote, paged: remote && !!library.browse });
    if (remote) await changePage(1);
  }

  /** @param page - Requested one-based page. Resolves missing intermediate cursors in order. */
  async function changePage(page: number): Promise<void> {
    if (state.pending || !Number.isInteger(page) || page < 1) return;
    if (!provider || source === undefined || (!state.paged && state.results.length)) {
      update({ page });
      return;
    }
    const library = provider, id = source, { query, subsets } = state;
    const token = ++revision;
    update({ pending: true, error: "" });
    try {
      if (!library.browse) {
        const results = subsets.length ? await library.search(id, query, subsets) : await library.search(id, query);
        if (token === revision) update({ results, page, total: results.length });
        return;
      }
      let { total, exact } = state;
      for (let index = 1; index <= page; index++) {
        if (cache.has(index)) continue;
        if (index > 1 && !cursors.has(index)) break;
        const cursor = cursors.get(index);
        const response = subsets.length
          ? await library.browse(id, query, pageSize, cursor, subsets)
          : await library.browse(id, query, pageSize, cursor);
        if (token !== revision) return;
        cache.set(index, response.items);
        if (response.nextCursor !== undefined) cursors.set(index + 1, response.nextCursor);
        exact = response.total !== undefined || response.nextCursor === undefined;
        total = response.total ?? (exact ? (index - 1) * pageSize + response.items.length : index * pageSize + 1);
      }
      // A failed or out-of-range jump must not erase the last successful page.
      const results = cache.get(page);
      if (results) update({ page, results, total, exact });
    } catch (error) {
      if (token === revision) update({ error: error instanceof Error ? error.message : String(error) });
    } finally {
      if (token === revision) update({ pending: false });
    }
  }

  return { snapshot: () => state, subscribe, reset, invalidate, search, changePage };
}
