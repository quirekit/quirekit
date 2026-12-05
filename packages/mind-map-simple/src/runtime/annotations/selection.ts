import { MIND_MAP_TEXT_TARGET } from "../input/target";
import type { SimpleInstance } from "../../vendor/types";
import { setMindMapSelection } from "../../vendor/selection";
import { MIND_MAP_OVERLAY_ATTRIBUTE } from "../overlay/layer";
import { ANNOTATION_HIT_ATTRIBUTE } from "./drawing";

/** Instance-owned inputs of annotation selection. */
export interface MindMapAnnotationSelectionOptions {
  /** @returns Whether deleting is unavailable (read-only, composing or busy). */ blocked(): boolean;
  /** Redraws the annotations so the selected one shows its halo. */ redraw(): void;
  /** Publishes the changed selection to the host. */ changed(): void;
  /** @param id - Annotation deleted with Delete or Backspace. @returns One undoable removal. */ remove(id: string): Promise<void>;
  /** @param reason - Failure of a removal. */ report(reason: unknown): void;
}

/**
 * Lets one relation, summary or boundary be selected by clicking its outline or caption. Selecting
 * it clears the topic selection and selecting a topic clears it, so the canvas has one selection at a
 * time. Delete or Backspace removes it and Escape or a press elsewhere deselects it.
 * @param instance - Owned renderer. @param mount - Canvas boundary. @param options - Drawing, host notification and removal.
 * @returns Current selection, programmatic selection, its world bounds and cleanup.
 */
export function bindMindMapAnnotationSelection(instance: SimpleInstance, mount: HTMLElement, options: MindMapAnnotationSelectionOptions) {
  let selected: string | null = null, selecting = false, swallowing = false;
  const owner = mount.ownerDocument.defaultView ?? window, listeners = new AbortController();
  /** @param id - Annotation to select, or null. */
  function select(id: string | null): void {
    if (selected === id) return;
    selected = id;
    if (id && instance.renderer.activeNodeList.length) {
      selecting = true;
      try { setMindMapSelection(instance, []); } finally { selecting = false; }
    }
    options.redraw(); options.changed();
  }
  /** @returns Group drawn for the selected annotation, if it is visible. */
  function element(): SVGGElement | undefined {
    return selected === null ? undefined
      : [...instance.draw.node.querySelectorAll<SVGGElement>("[data-qk-mind-annotation]")].find(group => group.dataset.qkMindAnnotation === selected);
  }
  /** @param event - Any canvas press; an annotation outline selects it, anything else outside the overlay deselects. */
  function press(event: PointerEvent): void {
    const target = event.target as Element;
    swallowing = false;
    if (!mount.contains(target) || target.closest(`[${MIND_MAP_OVERLAY_ATTRIBUTE}]`) || ![0, 2].includes(event.button)) return;
    const id = target.closest(`[${ANNOTATION_HIT_ATTRIBUTE}]`)?.getAttribute(ANNOTATION_HIT_ATTRIBUTE);
    if (!id) { select(null); return; }
    // The press belongs to the annotation: no pan, marquee or topic selection follows it.
    event.stopPropagation(); swallowing = true;
    mount.focus({ preventScroll: true }); select(id);
  }
  /**
   * @param event - Mouse events of the same press, kept from the renderer's own click handling. Selecting
   * redraws the outline under the pointer, so the browser may send no click; the press's mouseup ends it.
   */
  function swallow(event: Event): void {
    const target = event.target as Element;
    if (!swallowing || !mount.contains(target) || target.closest(`[${MIND_MAP_OVERLAY_ATTRIBUTE}]`)) return;
    event.stopPropagation();
    if (event.type === "click") swallowing = false;
    else if (event.type === "mouseup") owner.setTimeout(() => { swallowing = false; });
  }
  /** @param event - Keys while an annotation is selected; handled before the canvas's topic shortcuts. */
  function key(event: KeyboardEvent): void {
    const target = event.target as Element;
    if (selected === null || event.isComposing || !mount.contains(target) || target.closest(`[${MIND_MAP_OVERLAY_ATTRIBUTE}],${MIND_MAP_TEXT_TARGET}`)) return;
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); select(null); }
    else if ((event.key === "Delete" || event.key === "Backspace") && !options.blocked()) {
      event.preventDefault(); event.stopPropagation();
      const id = selected; select(null);
      options.remove(id).catch(options.report);
    }
  }
  /** A selected topic replaces the annotation selection. */
  function topicSelected(): void { if (!selecting && instance.renderer.activeNodeList.length) select(null); }
  /** Drops the selection when undo or another edit removed its annotation. */
  function rendered(): void {
    if (selected !== null && !(instance.renderer.renderTree.data._quirekitAnnotations ?? []).some(item => item.id === selected)) {
      selected = null; options.changed();
    }
  }
  owner.addEventListener("pointerdown", press, { capture: true, signal: listeners.signal });
  for (const type of ["mousedown", "mouseup", "click"]) owner.addEventListener(type, swallow, { capture: true, signal: listeners.signal });
  owner.addEventListener("keydown", key, { capture: true, signal: listeners.signal });
  instance.on("node_active", topicSelected); instance.on("node_tree_render_end", rendered);
  return {
    /** @returns Selected annotation identity, or null. */ selected: () => selected,
    select,
    /** @returns World rectangle of the selected annotation, or null. */
    bounds() {
      const box = element()?.getBBox();
      return box ? { x: box.x, y: box.y, width: box.width, height: box.height } : null;
    },
    /** Removes every listener. */
    dispose(): void { listeners.abort(); instance.off("node_active", topicSelected); instance.off("node_tree_render_end", rendered); },
  };
}
