import type { Editor } from "@quirekit/core";
import { registerBlockDataViewRenderer } from "./registry";
import { createBlockDataViewSurface } from "./view";
import type { BlockDataViewEntry, BlockDataViewSurface } from "./types";

/**
 * @param editor - The continuous document owning the mounted widgets.
 * @param publish - Render controlled entries inside the current framework provider.
 * @returns Cleanup that revokes all outstanding per-node actions before unmount.
 */
export function bindBlockDataViews(editor: Editor, publish: (entries: readonly BlockDataViewEntry[]) => void) {
  const entries = new Map<BlockDataViewSurface,BlockDataViewEntry>();
  let sequence = 0, editable = editor.isEditable, pending = false, alive = true;
  /** Coalesce a page of widgets mounted together or a permission change into one update. */
  function schedule() {
    if (pending || !alive) return;
    pending = true;
    queueMicrotask(() => { pending = false; if (alive) publish([...entries.values()]); });
  }
  const release = registerBlockDataViewRenderer(editor, context => {
    const key = ++sequence;
    const surface = createBlockDataViewSurface(context,update,() => { entries.delete(surface); schedule(); });
    /** Publish this source only when its identity or write policy actually changes. */
    function update() {
      entries.set(surface,{key,surface,state:surface.snapshot()});
      schedule();
    }
    update();
    return surface;
  });
  /** Ordinary edits outside a widget only read the editor's current permission. */
  function syncEditable() {
    if (editable === editor.isEditable) return;
    editable = editor.isEditable;
    for (const surface of entries.keys()) surface.syncEditable();
  }
  editor.on("update",syncEditable);
  return () => {
    alive = false;
    release(); editor.off("update",syncEditable);
    for (const surface of entries.keys()) surface.destroy();
  };
}
