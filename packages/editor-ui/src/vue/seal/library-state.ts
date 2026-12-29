import { ref, shallowRef } from "vue";
import { createEditorSealWriter } from "../../controls/seal/persistence";
import type { SealLibraryItem, SealLibraryStore } from "@quirekit/seal";
import type { EditorSealLibraryDraft } from "./types";

/**
 * Owns creation and editing state while the host owns identity and persistence.
 * @param store - Host library service.
 * @param createId - Host UUID allocator.
 * @returns Library state and awaited persistence operations.
 */
export function useEditorSealLibrary(store: SealLibraryStore, createId: () => string) {
  const items = shallowRef<readonly SealLibraryItem[]>([]), editing = shallowRef<SealLibraryItem>();
  const open = ref(false), kind = ref<"signature" | "seal">("signature"), error = ref("");
  let write = createEditorSealWriter(store,createId);

  /** Reads a fresh library snapshot and retains a visible failure. */
  async function load(): Promise<void> {
    try { items.value = await store.list(); error.value = ""; }
    catch (cause) { error.value = cause instanceof Error ? cause.message : String(cause); }
  }
  /** @param value - Appearance family to create. */
  function create(value: "signature" | "seal"): void { kind.value = value; editing.value = undefined; write = createEditorSealWriter(store,createId); open.value = true; }
  /** @param item - Saved item to edit without changing its identity. */
  function edit(item: SealLibraryItem): void { editing.value = item; write = createEditorSealWriter(store,createId,item); kind.value = item.kind; open.value = true; }
  /** @param draft - New appearance. Persists before the creation dialog can close. */
  async function save(draft: EditorSealLibraryDraft): Promise<void> {
    items.value = await write(draft);
    items.value = await store.list();
  }
  /** @param item - Item to remove. */
  async function remove(item: SealLibraryItem): Promise<void> {
    try { await store.remove(item.id); await load(); }
    catch (cause) { error.value = cause instanceof Error ? cause.message : String(cause); }
  }
  return { items, editing, open, kind, error, load, create, edit, save, remove };
}
