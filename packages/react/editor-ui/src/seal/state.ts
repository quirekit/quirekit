import { useCallback, useEffect, useRef, useState } from "react";
import type { SealLibraryItem, SealLibraryStore } from "@quirekit/seal";
import { createEditorSealWriter, type EditorSealLibraryDraft } from "@quirekit/editor-ui/controls";

/** @param store - Product library. @param createId - UUID allocator.
 * @returns A reusable library controller for the React picker and creation dialog. */
export function useEditorSealLibrary(store: SealLibraryStore, createId:()=>string) {
  const [items,update] = useState<readonly SealLibraryItem[]>([]);
  const [error,report] = useState("");
  const [draft,show] = useState<{
    selection:{kind:SealLibraryItem["kind"]; item?:SealLibraryItem};
    write:ReturnType<typeof createEditorSealWriter>;
  }>();
  const revision = useRef(0);
  const load = useCallback(async () => {
    const token = ++revision.current;
    try {
      const result = await store.list();
      if (token === revision.current) { update(result); report(""); }
    } catch (cause) {
      if (token === revision.current) report(cause instanceof Error ? cause.message : String(cause));
    }
  },[store]);
  useEffect(() => {
    show(undefined);
    update([]);
    void load();
    return () => { ++revision.current; };
  },[load]);
  /** @param kind - New appearance family. */
  function create(kind:SealLibraryItem["kind"]) {
    show({selection:{kind},write:createEditorSealWriter(store,createId)});
  }
  /** @param item - Prior design to update without replacing its binding metadata. */
  function edit(item:SealLibraryItem) {
    show({selection:{kind:item.kind,item},write:createEditorSealWriter(store,createId,item)});
  }
  /** @param value - Rendered appearance to persist before the dialog closes. */
  async function saveItem(value:EditorSealLibraryDraft) {
    if (!draft) throw new Error("No seal is being edited.");
    const token = ++revision.current;
    const result = await draft.write(value);
    if (token === revision.current) {update(result);report("");}
  }
  /** @param item - Item to delete from this library. */
  async function remove(item:SealLibraryItem) {
    const token = ++revision.current;
    try {
      await store.remove(item.id);
      if (token === revision.current) await load();
    } catch (cause) {
      if (token === revision.current) report(cause instanceof Error ? cause.message : String(cause));
    }
  }
  return {items,error,load,remove,create,edit,selection:draft?.selection,close:()=>show(undefined),saveItem};
}
