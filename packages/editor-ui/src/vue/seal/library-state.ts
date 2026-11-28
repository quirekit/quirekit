import { ref, shallowRef } from "vue";
import { createSealLibraryItem, type SealLibraryItem, type SealLibraryStore } from "@quirekit/seal";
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
  let creating: SealLibraryItem | undefined;

  /** Reads a fresh library snapshot and retains a visible failure. */
  async function load(): Promise<void> {
    try { items.value = await store.list(); error.value = ""; }
    catch (cause) { error.value = cause instanceof Error ? cause.message : String(cause); }
  }
  /** @param value - Appearance family to create. */
  function create(value: "signature" | "seal"): void { kind.value = value; editing.value = undefined; creating = undefined; open.value = true; }
  /** @param item - Saved item to edit without changing its identity. */
  function edit(item: SealLibraryItem): void { editing.value = item; creating = undefined; kind.value = item.kind; open.value = true; }
  /** @param draft - New appearance. Persists before the creation dialog can close. */
  async function save(draft: EditorSealLibraryDraft): Promise<void> {
    // Creation inputs are plain serializable data, even when a form supplies Vue-backed design fields.
    const plain = { ...draft, png: draft.png.slice(), size: { ...draft.size }, source: JSON.parse(JSON.stringify(draft.source)) as SealLibraryItem["source"] };
    const current = editing.value;
    if (current) {
      /** @param latest - Item at the storage commit boundary. @returns Updated appearance with current metadata. */
      const update = (latest: SealLibraryItem | undefined): SealLibraryItem => {
        if (!latest) throw new Error("签名或印章已删除，请重新创建。");
        return { ...latest, ...plain };
      };
      if (store.update) await store.update(current.id, update);
      else await store.save(update((await store.list()).find(item => item.id === current.id)));
    } else {
      // A successful write can be followed by a failed refresh. Retain the identity so retry updates that same item.
      creating ??= createSealLibraryItem(plain, createId());
      await store.save({ ...creating, ...plain });
    }
    items.value = await store.list();
  }
  /** @param item - Item to remove. */
  async function remove(item: SealLibraryItem): Promise<void> {
    try { await store.remove(item.id); await load(); }
    catch (cause) { error.value = cause instanceof Error ? cause.message : String(cause); }
  }
  return { items, editing, open, kind, error, load, create, edit, save, remove };
}
