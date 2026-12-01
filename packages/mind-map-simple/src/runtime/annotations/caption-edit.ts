import type { MindMapAnnotation } from "@quirekit/mind-map";
import type { SimpleInstance } from "../../vendor/types";
import { ANNOTATION_HIT_ATTRIBUTE } from "./drawing";
import { mindMapRuntimeMessages } from "../locale";

/** Longest admitted caption, in UTF-16 code units. */
const MAX_CAPTION = 160;

/** Instance-owned inputs of inline caption editing. */
export interface MindMapCaptionEditOptions {
  /** Translated control layer that hosts the editor. */ readonly overlay: HTMLElement;
  /** @returns Whether authoring is unavailable (read-only, composing or busy). */ blocked(): boolean;
  /** @param annotation - Same object with the edited caption. @returns One undoable update. */ save(annotation: MindMapAnnotation): Promise<void>;
  /** @param reason - Failure of a save. */ report(reason: unknown): void;
}

/**
 * Edits an annotation's caption in place: double-clicking its caption, or a relation's line, opens a
 * text field over the caption. Enter or leaving the field saves, Shift + Enter adds a line and Escape
 * cancels. The field lives in the canvas overlay, so it pans with the drawing.
 * @param instance - Owned renderer. @param mount - Canvas boundary. @param options - Host layer, permission and saving.
 * @returns Programmatic editing by identity and cleanup.
 */
export function bindMindMapCaptionEditing(instance: SimpleInstance, mount: HTMLElement, options: MindMapCaptionEditOptions) {
  let field: HTMLTextAreaElement | undefined, box: DOMRect | undefined, editing: MindMapAnnotation | undefined;
  /** Places the field over the caption at the current zoom. */
  function place(): void {
    if (!field || !box) return;
    const scale = instance.view.scale, width = Math.max(120, box.width * scale + 24);
    Object.assign(field.style, { left: `${(box.x + box.width / 2) * scale - width / 2}px`, top: `${box.y * scale - 4}px`, width: `${width}px`,
      fontSize: `${14 * scale}px`, lineHeight: `${19 * scale}px` });
    field.style.height = "auto"; field.style.height = `${field.scrollHeight}px`;
  }
  /** @param commit - Whether the typed caption is saved. */
  function close(commit: boolean): void {
    const current = field, item = editing;
    if (!current || !item) return;
    field = undefined; editing = undefined; box = undefined;
    current.remove();
    instance.off("view_data_change", place); instance.off("node_tree_render_start", closeSaving);
    mount.focus({ preventScroll: true });
    const text = current.value.slice(0, MAX_CAPTION);
    if (commit && text !== item.text && !options.blocked()) options.save({ ...item, text }).catch(options.report);
  }
  /** Saves before a relayout moves the caption. */
  function closeSaving(): void { close(true); }
  /** @param event - Double-click; only annotation captions and outlines are claimed. */
  function open(event: MouseEvent): void {
    const id = (event.target as Element).closest(`[${ANNOTATION_HIT_ATTRIBUTE}]`)?.getAttribute(ANNOTATION_HIT_ATTRIBUTE);
    if (!id) return;
    event.preventDefault(); event.stopPropagation();
    edit(id);
  }
  /** @param id - Annotation whose caption opens for editing. */
  function edit(id: string): void {
    const item = (instance.renderer.renderTree.data._quirekitAnnotations ?? []).find(entry => entry.id === id);
    const group = [...instance.draw.node.querySelectorAll<SVGGElement>("[data-qk-mind-annotation]")].find(element => element.dataset.qkMindAnnotation === id);
    if (!item || !group || options.blocked()) return;
    close(true);
    // The caption's own box, or the middle of the outline when there is no caption yet.
    const caption = group.querySelector<SVGGraphicsElement>(`g[${ANNOTATION_HIT_ATTRIBUTE}]`);
    const line = group.querySelector<SVGGeometryElement>(`path[${ANNOTATION_HIT_ATTRIBUTE}],rect[${ANNOTATION_HIT_ATTRIBUTE}]`);
    const middle = line?.getPointAtLength(line.getTotalLength() / 2);
    const bounds = caption?.getBBox();
    box = bounds ? new DOMRect(bounds.x, bounds.y, bounds.width, bounds.height) : new DOMRect((middle?.x ?? 0) - 40, (middle?.y ?? 0) - 12, 80, 22);
    editing = item;
    field = mount.ownerDocument.createElement("textarea");
    field.value = item.text; field.maxLength = MAX_CAPTION; field.rows = 1;
    field.setAttribute("aria-label", mindMapRuntimeMessages(mount.lang).caption);
    field.style.cssText = "position:absolute;box-sizing:border-box;margin:0;padding:2px 6px;resize:none;overflow:hidden;pointer-events:auto;text-align:center;"
      + "font:inherit;border:1.5px solid var(--qk-mind-accent,#4855ec);border-radius:4px;background:var(--qk-mind-surface,#fff);color:inherit;outline:none;";
    field.addEventListener("keydown", (key) => {
      if (key.isComposing || key.keyCode === 229) return;
      if (key.key === "Escape") { key.preventDefault(); close(false); }
      else if (key.key === "Enter" && !key.shiftKey) { key.preventDefault(); close(true); }
    });
    field.addEventListener("input", place);
    field.addEventListener("blur", () => close(true));
    options.overlay.append(field); place();
    instance.on("view_data_change", place); instance.on("node_tree_render_start", closeSaving);
    field.focus({ preventScroll: true }); field.select();
  }
  mount.addEventListener("dblclick", open, true);
  return {
    edit,
    /** Saves an open field and removes the listener. */
    dispose(): void { close(true); mount.removeEventListener("dblclick", open, true); },
  };
}
