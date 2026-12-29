import { isSystemKind, kindMatches, type ActivityEvent, type ActivityFilter, type ActivityStore } from "@quirekit/edit-history";
import type { EditorUIActivitySource, EditorActivityPageState } from "./types";

/**
 * @param store - Host persistence adapter with its own read policies.
 * @param documentId - Active document.
 * @param viewer - Optional identity passed to list for redaction.
 * @returns A source scoped to this document and identity.
 */
export function editorActivitySource(store: Pick<ActivityStore, "list" | "subscribe">, documentId: string, viewer?: string): EditorUIActivitySource {
  const subscribe = store.subscribe?.bind(store);
  return {
    async list(query) {
      const page = await store.list({ ...query, documentId, ...(viewer !== undefined && { viewer }) });
      return { ...page, items: page.items.filter(event => event.documentId === documentId) };
    },
    // A room push has no viewer policy. A filtered listing must never be supplemented by raw room events.
    ...(subscribe && viewer === undefined && { subscribe: (after, receive) => subscribe(documentId, after, event => {
      if (event.documentId === documentId) receive(event);
    }) }),
  };
}

/** @returns Paginated, live activity with one source and filter active at a time. */
export function createEditorActivityPages() {
  const listeners = new Set<() => void>();
  let state: EditorActivityPageState = { actors: new Map(), events: [], cursor: undefined, loading: true, failed: false };
  let generation = 0;
  let source: EditorUIActivitySource | undefined;
  let filter: ActivityFilter = {};
  let stop: (() => void) | undefined;

  /** @param update - Only publish a complete page transition, including the known member list. */
  function publish(update: Partial<EditorActivityPageState>): void {
    state = { ...state, ...update };
    for (const notify of listeners) notify();
  }
  /** @param list - Newly loaded records whose members remain selectable across filters. @returns Existing map when all actors are known. */
  function remember(list: readonly ActivityEvent[]): ReadonlyMap<string,string> {
    let next: Map<string, string> | undefined;
    for (const { actor } of list) {
      if ((next ?? state.actors).has(actor.id)) continue;
      next ??= new Map(state.actors);
      next.set(actor.id, actor.name ?? actor.id);
    }
    return next ?? state.actors;
  }
  /** Invalidate pending requests before detaching the previous source. */
  function disconnect(): void {
    generation++;
    stop?.();
    stop = undefined;
  }

  /** @param token - Generation that owns both the listing and its live updates. @param owner - Source of confirmed activity. */
  function follow(token: number, owner: EditorUIActivitySource): void {
    const query = filter;
    if (owner.subscribe) {
      stop = owner.subscribe(state.events[0]?.sequence ?? 0, event => {
        if (token !== generation || event.sequence <= (state.events[0]?.sequence ?? 0)) return;
        if (query.actors && !query.actors.includes(event.actor.id)) return;
        if (query.system === false && isSystemKind(event.kind)) return;
        if (query.since && event.acceptedAt < query.since) return;
        if (query.kinds && !query.kinds.some(kind => kindMatches(event.kind, kind))) return;
        publish({ events: [event, ...state.events], actors: remember([event]) });
      });
    } else if (owner.refreshMs) {
      let polling = false;
      const timer = setInterval(async () => {
        if (polling || state.loading) return;
        polling = true;
        try {
          const page = await owner.list({ limit: 50, filter: query });
          if (token !== generation) return;
          const newest = state.events[0]?.sequence ?? 0;
          const fresh = page.items.filter(event => event.sequence > newest);
          if (fresh.length) publish({ events: [...fresh, ...state.events], actors: remember(fresh) });
        } catch {
          // Keep the last successful listing visible until the next poll.
        } finally { polling = false; }
      }, owner.refreshMs);
      stop = () => clearInterval(timer);
    }
  }

  /** @param reset - Start a new query, dropping the previous cursor and subscription. */
  async function load(reset: boolean): Promise<void> {
    if (!source || !reset && (state.loading || !state.cursor)) return;
    if (reset) disconnect();
    const token = generation;
    publish({ loading: true, failed: false, ...(reset && { events: [], cursor: undefined }) });
    try {
      const page = await source.list({ limit: 50, filter, ...(reset ? {} : { cursor: state.cursor }) });
      if (token !== generation) return;
      const seen = new Set(state.events.map(item => item.id));
      const events = reset ? page.items : [...state.events, ...page.items.filter(item => !seen.has(item.id))];
      publish({ events, cursor: page.cursor, actors: remember(page.items), loading: false });
      if (reset && token === generation) follow(token, source);
    } catch {
      if (token === generation) publish({ loading: false, failed: true });
    }
  }
  /** @param owner - Document and viewer authority. @param query - Current visible filters. */
  function activate(owner: EditorUIActivitySource, query: ActivityFilter): void {
    if (owner !== source) state = { ...state, actors: new Map() };
    source = owner;
    filter = query;
    void load(true);
  }
  /** @param notify - Callback after a state transition. @returns Subscription cleanup. */
  function subscribe(notify: () => void): () => void {
    listeners.add(notify);
    return () => { listeners.delete(notify); };
  }
  return { getSnapshot: () => state, subscribe, activate, load, disconnect };
}
