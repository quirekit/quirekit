import type { VersionRecord, VersionStore } from "@quirekit/edit-history";
import type { EditorVersionPageState } from "./types";

/**
 * @param versions - Host with authority to return snapshots.
 * @param documentId - The one document this session can display.
 * @returns A document-scoped version list. Only the host can authorize saves.
 */
export function createEditorVersionPages(versions: Pick<VersionStore, "list">, documentId: string) {
  const listeners = new Set<() => void>();
  let generation = 0, request = 0;
  let state: EditorVersionPageState = { items: [], cursor: undefined, loading: true, failed: false, saving: false, saveFailed: false };
  /** @param update - A complete state transition. */
  function publish(update: Partial<EditorVersionPageState>): void {
    state = { ...state, ...update };
    for (const notify of listeners) notify();
  }
  /** @param notify - Called when a page or task settles. @returns Subscription cleanup. */
  function subscribe(notify: () => void): () => void {
    listeners.add(notify);
    return () => { listeners.delete(notify); };
  }
  /** Cancel ownership of outstanding reads and saves without changing the host store. */
  function disconnect(): void {
    generation++;
    request++;
    if (state.saving) state = { ...state, saving:false };
  }
  /** @param reset - Read the latest page or resume a previous continuation. */
  async function load(reset: boolean): Promise<void> {
    if (!reset && (state.loading || !state.cursor)) return;
    const token = ++request;
    const cursor = reset ? undefined : state.cursor;
    publish({ loading:true, failed:false });
    try {
      const page = await versions.list({ documentId, limit:30, ...(cursor && {cursor}) });
      if (request !== token) return;
      const items = reset ? [] : [...state.items];
      const seen = new Set(items.map(item => item.id));
      for (const item of page.items) {
        if (item.documentId !== documentId || seen.has(item.id)) continue;
        seen.add(item.id);
        items.push(item);
      }
      publish({ items, cursor:page.cursor, loading:false });
    } catch {
      if (request === token) publish({ loading:false, failed:true });
    }
  }
  /** @param command - Save through the owning editor. @returns Whether this document can clear the input. */
  async function save(command: () => Promise<VersionRecord>): Promise<boolean> {
    if (state.saving) return false;
    const token = generation;
    publish({saving:true, saveFailed:false});
    try {
      const record = await command();
      if (token !== generation) return false;
      if (record.documentId !== documentId) {
        publish({saving:false, saveFailed:true});
        return false;
      }
      await load(true);
      if (token !== generation) return false;
      publish({saving:false});
      return true;
    } catch {
      if (token === generation) publish({saving:false, saveFailed:true});
      return false;
    }
  }
  return { getSnapshot: () => state, subscribe, disconnect, load, save };
}
