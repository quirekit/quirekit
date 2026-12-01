import type { MindMapAnnotation } from "@quirekit/mind-map";
import type { SimpleInstance } from "../../vendor/types";
import { bindMindMapAnnotations } from "./binding";
import { bindMindMapCaptionEditing } from "./caption-edit";
import { bindMindMapAnnotationSelection } from "./selection";
import { bindMindMapRelationHandles } from "./handles";

/** Instance-owned inputs of the annotation runtime. */
export interface MindMapAnnotationRuntimeOptions {
  /** Translated control layer for the caption field. */ readonly overlay: HTMLElement;
  /** @returns Whether authoring is unavailable (read-only, composing or busy). */ blocked(): boolean;
  /** Publishes selection changes to the host. */ changed(): void;
  /** @param annotation - Updated object. @returns One undoable update. */ save(annotation: MindMapAnnotation): Promise<void>;
  /** @param id - Removed object. @returns One undoable removal. */ remove(id: string): Promise<void>;
  /** @param reason - Failure of a save or removal. */ report(reason: unknown): void;
}

/**
 * Draws relations, summaries and boundaries and lets one be selected, its caption edited in place and,
 * for a relation, its ends and curve handles dragged.
 * @param instance - Owned renderer. @param mount - Canvas boundary. @param options - Overlay, permission, host notification and mutations.
 * @returns Selection access, caption editing and cleanup.
 */
export function bindMindMapAnnotationRuntime(instance: SimpleInstance, mount: HTMLElement, options: MindMapAnnotationRuntimeOptions) {
  let selected: () => string | null = () => null, refresh = () => {};
  const drawing = bindMindMapAnnotations(instance, mount, () => selected());
  const selection = bindMindMapAnnotationSelection(instance, mount, { blocked: options.blocked, changed: options.changed,
    redraw: () => { drawing.render(); refresh(); }, remove: options.remove, report: options.report });
  selected = selection.selected;
  const handles = bindMindMapRelationHandles(instance, { overlay: options.overlay, selected: selection.selected, curve: drawing.curve,
    render: drawing.render, blocked: options.blocked, save: options.save, report: options.report });
  refresh = handles.refresh;
  // Registered after the drawing's own relayout, so the handles read the new curves.
  instance.on("node_tree_render_end", refresh); instance.on("view_data_change", refresh);
  const captions = bindMindMapCaptionEditing(instance, mount, { overlay: options.overlay, blocked: options.blocked, save: options.save, report: options.report });
  return {
    selected: selection.selected, select: selection.select, editCaption: captions.edit,
    /** @returns World rectangle of the selected annotation, including a relation's curve handles, or null. */
    bounds() {
      const box = selection.bounds(), id = selection.selected(), curve = id ? drawing.curve(id) : undefined;
      if (!box || !curve) return box;
      const xs = [box.x, box.x + box.width, curve.startControl.x, curve.endControl.x], ys = [box.y, box.y + box.height, curve.startControl.y, curve.endControl.y];
      const x = Math.min(...xs), y = Math.min(...ys);
      return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
    },
    /** Saves an open caption and removes every layer and listener. */
    dispose(): void {
      instance.off("node_tree_render_end", refresh); instance.off("view_data_change", refresh);
      captions.dispose(); handles.dispose(); selection.dispose(); drawing.dispose();
    },
  };
}
