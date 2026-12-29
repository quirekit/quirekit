import { createSealLibraryItem, type SealLibraryItem, type SealLibraryStore } from "@quirekit/seal";
import type { EditorSealLibraryDraft } from "./types";

/** @param store - Host storage provider. @param createId - Host identity allocator.
 * @param current - Existing item when editing. @returns A writer scoped to one dialog, safe to retry until dismissal. */
export function createEditorSealWriter(store:SealLibraryStore,createId:()=>string,current?:SealLibraryItem) {
  let creating: SealLibraryItem | undefined;
  /** @param draft - Accepted design and rendered image. @returns Refreshed library contents after persistence. */
  return async function save(draft: EditorSealLibraryDraft) {
    // Creation inputs are plain serializable data, even when a form supplies Vue-backed design fields.
    const plain = { ...draft, png: draft.png.slice(), size: { ...draft.size }, source: JSON.parse(JSON.stringify(draft.source)) as SealLibraryItem["source"] };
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
    return store.list();
  };
}
