import type { SimpleInstance } from "../../vendor/types";
import type { MindMapBounds, MindMapEditorCommand } from "../../types";
import { mindMapRuntimeMessages } from "../locale";
import { mindMapHandleCenter, mindMapHandleSides, type MindMapHandleSide } from "./placement";

/** Handle diameter in CSS pixels; constant at every zoom. */
const SIZE = 20;
const PLUS = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

/** Instance-owned inputs of the quick-add handles. */
export interface MindMapHandleOptions {
  /** @returns Whether authoring is currently unavailable (read-only, composing or busy). */ blocked(): boolean;
  /** @returns Local visible geometry, reused until the next layout. */ nearby(): readonly MindMapBounds[];
  /** @param command - Topic creation requested by a handle. */ execute(command: MindMapEditorCommand): void;
}

/**
 * Shows "+" buttons beside the single selected topic, like design-oriented mind map tools: one adds a
 * subtopic on the side children grow, the other a sibling. They live in the canvas overlay, which
 * pans with the drawing; zoom, selection and relayout re-place them synchronously from world
 * geometry. They hide while text is edited, a gesture is in progress or several topics are selected.
 * @param instance - Owned renderer. @param overlay - Translated control layer of the canvas.
 * @param options - Permission gate and command execution.
 * @returns Refresh (after permission changes) and cleanup.
 */
export function bindMindMapHandles(instance: SimpleInstance, overlay: HTMLElement, options: MindMapHandleOptions) {
  let pressing = false, closed = false;
  const buttons = new Map<"child" | "sibling", HTMLButtonElement>();
  for (const kind of ["child", "sibling"] as const) {
    const button = overlay.ownerDocument.createElement("button");
    button.type = "button"; button.tabIndex = -1; button.dataset.qkMindHandle = kind; button.innerHTML = PLUS;
    button.style.cssText = `position:absolute;width:${SIZE}px;height:${SIZE}px;margin:${-SIZE / 2}px 0 0 ${-SIZE / 2}px;padding:0;display:none;`
      + "place-items:center;border:2px solid var(--qk-mind-surface,#fff);border-radius:50%;background:var(--qk-mind-accent,#4855ec);color:#fff;"
      + "cursor:pointer;pointer-events:auto;box-shadow:0 1px 3px rgb(0 0 0 / .18);transition:transform .12s;";
    if (kind === "sibling") {
      button.style.borderColor = button.style.color = "var(--qk-mind-accent,#4855ec)";
      button.style.background = "var(--qk-mind-surface,#fff)";
    }
    button.addEventListener("pointerenter", () => { button.style.transform = "scale(1.12)"; });
    button.addEventListener("pointerleave", () => { button.style.transform = ""; });
    button.addEventListener("click", (event) => {
      event.preventDefault();
      if (!options.blocked()) options.execute(kind === "child" ? "add-child" : "add-sibling");
    });
    overlay.append(button); buttons.set(kind, button);
  }
  /** @param button - Handle. @param side - Topic side, or undefined to hide. @param box - Topic rectangle in overlay pixels.
   * @param clearFold - Whether the fold control and this handle share a side.
   */
  function place(button: HTMLButtonElement, side: MindMapHandleSide | undefined, box: DOMRect | undefined, clearFold = false): void {
    if (!side || !box) { button.style.display = "none"; return; }
    let center = mindMapHandleCenter(box, side, clearFold);
    if (side === "bottom" && button === buttons.get("sibling")) {
      const { scale, x } = instance.view, nearby = options.nearby();
      // Slide along the lower edge if a narrow gap would cover the next title.
      const clear = (left: number) => left + x >= 10 && left + x <= instance.width - 10 && !nearby.some(other =>
        other.x * scale < left + 11 && (other.x + other.width) * scale > left - 11 &&
        other.y * scale < center.y + 11 && (other.y + other.height) * scale > center.y - 11);
      if (!clear(center.x)) {
        const other = buttons.get("child")!;
        const childX = Number.parseFloat(other.style.left), childY = Number.parseFloat(other.style.top);
        const left = [box.left - 16, box.right + 16].find(at => Math.hypot(at - childX, center.y - childY) >= 22 && clear(at));
        if (left !== undefined) center = { x: left, y: center.y };
      }
    }
    button.style.left = `${center.x}px`; button.style.top = `${center.y}px`; button.style.display = "grid";
  }
  /** Places the handles from the selected topic's world rectangle; no layout reads. */
  function update(): void {
    if (closed) return;
    const active = instance.renderer.activeNodeList, node = active.length === 1 ? active[0] : undefined;
    const hidden = !node?.group || pressing || options.blocked() || !!instance.renderer.textEdit.getCurrentEditNode();
    const scale = instance.view.scale;
    const box = hidden ? undefined : new DOMRect(node.left * scale, node.top * scale, node.width * scale, node.height * scale);
    const sides = node ? mindMapHandleSides(instance.opt.layout, node.dir, node.isRoot) : undefined;
    const messages = mindMapRuntimeMessages(overlay.closest<HTMLElement>("[lang]")?.lang);
    buttons.get("child")!.title = messages.addChild; buttons.get("child")!.setAttribute("aria-label", messages.addChild);
    buttons.get("sibling")!.title = messages.addSibling; buttons.get("sibling")!.setAttribute("aria-label", messages.addSibling);
    const hasFold = !!node && !node.isRoot && !!node.nodeData.children?.length;
    place(buttons.get("child")!, sides?.child, box, hasFold);
    place(buttons.get("sibling")!, sides?.sibling, box);
  }
  /** @param event - Canvas press; handles step aside while a drag moves topics or the view. */
  function press(event: PointerEvent): void {
    if (overlay.contains(event.target as Node)) return;
    pressing = true; update();
  }
  /** Shows the handles again once the press ends. */
  function release(): void { if (pressing) { pressing = false; update(); } }
  const mount = overlay.parentElement!;
  const events = ["node_active", "view_data_change", "node_tree_render_end", "before_show_text_edit", "hide_text_edit"];
  events.forEach(event => instance.on(event, update));
  mount.addEventListener("pointerdown", press, true);
  window.addEventListener("pointerup", release); window.addEventListener("pointercancel", release);
  update();
  return {
    refresh: update,
    /** Removes the buttons and every subscription. */
    dispose(): void {
      closed = true;
      events.forEach(event => instance.off(event, update));
      mount.removeEventListener("pointerdown", press, true);
      window.removeEventListener("pointerup", release); window.removeEventListener("pointercancel", release);
      buttons.forEach(button => button.remove());
    },
  };
}
