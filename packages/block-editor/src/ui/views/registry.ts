import type { Editor, QuireNodeViewRendererProps } from "@quirekit/core";
import type { BlockViewEntry, BlockViewSurface } from "./types";

/**
 * @param editor - Owner of these retained node views.
 * @param register - Node type's mount hook.
 * @param create - Builds the physical editing surface before any framework controls are attached.
 * @param publish - Observes membership changes only. Attribute updates stay within the affected view.
 * @returns Cleanup and lookup for actions targeting a specific document node.
 */
export function bindBlockViews<Surface extends BlockViewSurface>(
  editor: Editor, register: (editor: Editor, render: (props: QuireNodeViewRendererProps) => Surface) => () => void,
  create: (props: QuireNodeViewRendererProps, changed: () => void, removed: () => void) => Surface,
  publish: (views: readonly BlockViewEntry<Surface>[]) => void
) {
  const views = new Map<unknown, BlockViewEntry<Surface>>();
  let key = 0, editable = editor.isEditable;
  let queued = false, live = true;
  // Node views are created or released synchronously during a document update.
  // Snapshot membership once after that batch. Header updates stay synchronous.
  /** Schedules the final membership without copying each partially mounted document. */
  function membership(): void {
    if (queued || !live) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (live) publish([...views.values()]);
    });
  }
  const release = register(editor, props => {
    const listeners = new Set<() => void>();
    const surface = create(props, () => {
      for (const notify of listeners) notify();
    }, () => {
      listeners.clear();
      if (views.delete(surface.dom)) membership();
    });
    const entry: BlockViewEntry<Surface> = {
      key: ++key, surface,
      /** @param notify - Observe only this view. @returns Unsubscribe. */
      subscribe(notify) { listeners.add(notify); return () => { listeners.delete(notify); }; }
    };
    views.set(surface.dom, entry);
    membership();
    return surface;
  });
  /** Only permission changes require visiting every mounted view. */
  function permission(): void {
    if (editable === editor.isEditable) return;
    editable = editor.isEditable;
    for (const entry of views.values()) entry.surface.syncEditable?.();
  }
  editor.on("update", permission);
  /** @param node - Live view returned by the editor. @returns Its retained editing surface. */
  function find(node: unknown): Surface | undefined { return views.get(node)?.surface; }
  /** Release membership before destruction to avoid state writes to an unmounting host. */
  function dispose(): void {
    live = false;
    release();
    editor.off("update", permission);
    const pending = [...views.values()];
    views.clear();
    for (const entry of pending) entry.surface.destroy();
  }
  return {find, dispose};
}
