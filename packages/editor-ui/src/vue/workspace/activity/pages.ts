import { isSystemKind, kindMatches, type ActivityEvent, type ActivityFilter } from "@quirekit/edit-history";
import { onBeforeUnmount, ref, shallowRef, watch, type Ref } from "vue";
import type { EditorUIActivitySource } from "./types";

/**
 * @param source - Stable per document, viewer and store.
 * @param filter - Query shared by history pages and live updates.
 * @returns The current listing and its guarded pagination actions.
 */
export function useActivityPages(source: Readonly<Ref<EditorUIActivitySource>>, filter: Readonly<Ref<ActivityFilter>>) {
  const events = shallowRef<readonly ActivityEvent[]>([]);
  const actors = shallowRef(new Map<string, string>());
  const cursor = ref<string>();
  const loading = ref(false), failed = ref(false);
  let generation = 0;
  let stop: (() => void) | undefined;

  /** @param list - Newly loaded records whose members remain selectable across filters. */
  function remember(list: readonly ActivityEvent[]): void {
    const next = new Map(actors.value);
    for (const { actor } of list) if (!next.has(actor.id)) next.set(actor.id, actor.name ?? actor.id);
    if (next.size !== actors.value.size) actors.value = next;
  }

  /** Invalidate pending requests before detaching the previous source. */
  function disconnect(): void {
    generation++;
    stop?.();
    stop = undefined;
  }

  /** @param token - Generation that owns both the listing and its live updates. */
  function follow(token: number): void {
    const store = source.value, query = filter.value;
    if (store.subscribe) {
      stop = store.subscribe(events.value[0]?.sequence ?? 0, event => {
        if (token !== generation || event.sequence <= (events.value[0]?.sequence ?? 0)) return;
        if (query.actors && !query.actors.includes(event.actor.id)) return;
        if (query.system === false && isSystemKind(event.kind)) return;
        if (query.since && event.acceptedAt < query.since) return;
        if (query.kinds && !query.kinds.some(kind => kindMatches(event.kind, kind))) return;
        events.value = [event, ...events.value];
        remember([event]);
      });
    } else if (store.refreshMs) {
      let polling = false;
      const timer = setInterval(async () => {
        if (polling || loading.value) return;
        polling = true;
        try {
          const page = await store.list({ limit: 50, filter: query });
          if (token !== generation) return;
          const newest = events.value[0]?.sequence ?? 0;
          const fresh = page.items.filter(event => event.sequence > newest);
          if (fresh.length) {
            events.value = [...fresh, ...events.value];
            remember(fresh);
          }
        } catch {
          // Keep the last successful listing visible until the next poll.
        } finally { polling = false; }
      }, store.refreshMs);
      stop = () => clearInterval(timer);
    }
  }

  /** @param reset - Start a new query, dropping the previous cursor and subscription. */
  async function load(reset: boolean): Promise<void> {
    if (reset) {
      disconnect();
      cursor.value = undefined;
      events.value = [];
    } else if (loading.value || !cursor.value) return;
    const token = generation;
    loading.value = true;
    failed.value = false;
    try {
      const page = await source.value.list({ limit: 50, filter: filter.value, ...(reset ? {} : { cursor: cursor.value }) });
      if (token !== generation) return;
      events.value = reset ? page.items : [...events.value, ...page.items];
      cursor.value = page.cursor;
      remember(page.items);
      if (reset) follow(token);
    } catch {
      if (token === generation) failed.value = true;
    } finally {
      if (token === generation) loading.value = false;
    }
  }

  watch([source, filter], ([owner], previous) => {
    if (owner !== previous[0]) actors.value = new Map();
    void load(true);
  }, { immediate: true });
  onBeforeUnmount(disconnect);
  return { events, actors, cursor, loading, failed, load };
}
