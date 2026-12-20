import { isMindMapTextTarget } from "../input/target";
import type { SimpleInstance, SimpleNode } from "../../vendor/types";
import { setMindMapSelection } from "../../vendor/selection";
import { createMindMapDropResolver, mindMapDropLocation } from "./drop";
import { createMindMapGesturePreview } from "./preview";
import { belongsToMindMapSelection, mindMapHits } from "./selection";
import type { MindMapDropTarget, MindMapGestureOptions } from "./types";

/**
 * Owns pointer gestures; every pointer event is applied when it arrives, so a quick drag ends exactly
 * where it was released. Dragging empty canvas pans or draws a
 * marquee as the pointer mode chooses; Shift, Ctrl or ⌘ always draws an additive marquee. The
 * middle button, a selected main root or anything while Space is held pans; dragging a topic
 * moves its subtree. A read-only map pans on every drag, since mice have no other way to move it.
 * @param instance - Pinned renderer.
 * @param mount - Instance-owned event boundary.
 * @param options - Canonical mutations and native composition guard.
 * @returns Cancellation and disposal hooks.
 */
export function bindMindMapGestures(instance: SimpleInstance, mount: HTMLElement, options: MindMapGestureOptions) {
  let cancelCurrent: (() => void) | undefined;
  let panning = false;
  let suppressClick = false, suppressDoubleClick = false, space = false;
  const abort = new AbortController();
  /** @returns Whether authoring gestures (selection, moves, adding topics) are unavailable. */
  const locked = () => options.blocked() || options.readOnly();
  /** @returns Idle cursor: the hand while Space is held or the map is read-only. */
  const idleCursor = () => space || options.readOnly() ? "grab" : "";
  /** Cancels an unfinished preview without modifying canonical data. */
  function cancel(): void { cancelCurrent?.(); }
  /** @param event - Pointer beginning inside this instance only. */
  function down(event: PointerEvent): void {
    if (![0, 1].includes(event.button) || cancelCurrent) return;
    // Each real press starts a new sequence. A drag's trailing click can be
    // followed by dblclick; consuming the click must not release that guard.
    suppressClick = false; suppressDoubleClick = false;
    const target = event.target as Element;
    if (target.closest("[contenteditable],.smm-expand-btn,.smm-quick-create-child-btn,[data-qk-mind-overlay]")) return;
    if (options.blocked()) { event.preventDefault(); event.stopImmediatePropagation(); return; }
    // A read-only press only pans; the renderer must not see it, so it cannot select or activate topics.
    const viewing = options.readOnly();
    if (viewing) { event.preventDefault(); event.stopImmediatePropagation(); }
    instance.renderer.textEdit.hideEditTextBox();
    mount.focus({ preventScroll: true });
    const hits = mindMapHits(instance), group = target.closest(".smm-node");
    const hit = viewing ? undefined : hits.find(item => item.node.group?.node === group);
    const initialSelection = [...instance.renderer.activeNodeList];
    const additive = !viewing && (event.shiftKey || event.ctrlKey || event.metaKey);
    if (hit && additive) {
      setMindMapSelection(instance, initialSelection.includes(hit.node)
        ? initialSelection.filter(node => node !== hit.node) : [...initialSelection, hit.node]);
      suppressClick = true; suppressDoubleClick = true; return;
    }
    if (hit && !space && !initialSelection.includes(hit.node)) setMindMapSelection(instance, [hit.node]);
    // An empty-canvas press clears the selection only when it ends as a click, so panning keeps it.
    const clearOnClick = !viewing && !hit && !additive && !space && event.button === 0;
    const marquee = !viewing && !hit && !space && event.button === 0 && (additive || options.marquee());
    // A selected main root owns the whole-map translation, even when the pointer
    // starts on one of its selected descendants. Never detach those descendants.
    const pan = event.button === 1 || space || !hit && !marquee || !!hit && instance.renderer.activeNodeList.some(node => node.isRoot);
    const mode = pan ? "pan" : hit ? "drag" : "select";
    const selected = new Set(instance.renderer.activeNodeList.filter(node => !node.isRoot));
    const roots = new Set([...selected].filter(node => !node.isRoot && !belongsToMindMapSelectionParent(node, selected)));
    const moving = mode === "drag" ? hits.filter(item => belongsToMindMapSelection(item.node, roots)) : [];
    const rootHits = hits.filter(item => roots.has(item.node));
    const startX = event.clientX, startY = event.clientY, startView = { ...instance.view };
    const main = { x: instance.renderer.root.left, y: instance.renderer.root.top };
    const resolveDrop = mode === "drag" ? createMindMapDropResolver(hits, rootHits, moving, instance.opt.layout, startView.scale) : undefined;
    let x = startX, y = startY, dragging = false, lastX = 0, lastY = 0;
    let detach = event.altKey, destination: MindMapDropTarget | undefined;
    let preview: ReturnType<typeof createMindMapGesturePreview> | undefined;
    const gesture = new AbortController();
    /** @param active - Whether the pointer is still pressed, so it can be captured. Applies the latest pointer; never reads or writes the persistent tree. */
    function flush(active: boolean): void {
      const dx = x - startX, dy = y - startY;
      if (!dragging && Math.hypot(dx, dy) < 5) return;
      if (!dragging) {
        dragging = true; mount.style.cursor = mode === "pan" ? "grabbing" : "crosshair";
        // Capture only keeps a drag following the pointer outside the canvas; a pointer the browser already
        // released cannot be captured, and the drag still applies its final position.
        if (active) try { mount.setPointerCapture(event.pointerId); } catch { /* released or cancelled pointer */ }
      }
      const bounds = mount.getBoundingClientRect(), scale = startView.scale;
      if (mode === "pan") { instance.view.translateXY(dx - lastX, dy - lastY); lastX = dx; lastY = dy; return; }
      preview ??= createMindMapGesturePreview(mount, instance, moving);
      if (mode === "select") {
        const left = Math.min(startX, x) - bounds.left, top = Math.min(startY, y) - bounds.top;
        preview.rectangle(left, top, Math.abs(dx), Math.abs(dy));
        const l = (left - startView.x) / scale, t = (top - startView.y) / scale;
        const r = l + Math.abs(dx) / scale, b = t + Math.abs(dy) / scale;
        const found = hits.filter(item => item.x <= r && item.x + item.width >= l && item.y <= b && item.y + item.height >= t).map(item => item.node);
        setMindMapSelection(instance, additive ? [...new Set([...initialSelection, ...found])] : found);
      } else if (resolveDrop) {
        const worldX = (x - bounds.left - startView.x) / scale, worldY = (y - bounds.top - startView.y) / scale;
        destination = resolveDrop(worldX, worldY, detach);
        preview.drag(dx / scale, dy / scale, destination, { x: x - bounds.left, y: y - bounds.top });
      }
    }
    /** Clears every listener and transient element for this gesture. */
    function cleanup(): void {
      gesture.abort(); preview?.dispose(); mount.style.cursor = idleCursor();
      if (mount.hasPointerCapture(event.pointerId)) mount.releasePointerCapture(event.pointerId);
      cancelCurrent = undefined; panning = false;
      if (dragging) { suppressClick = true; suppressDoubleClick = true; }
    }
    cancelCurrent = () => {
      cleanup();
      // Closing inline text queues a layout after pointerdown. Cancelling that
      // pending click must not resurrect a selection the blank click just cleared.
      // A pan only moves the view; ending it early keeps the view where it is.
      if (mode === "select" && dragging) setMindMapSelection(instance, initialSelection);
    };
    panning = mode === "pan";
    /** @param next - Latest event belonging to the initiating pointer. */
    function move(next: PointerEvent): void {
      if (next.pointerId !== event.pointerId) return;
      x = next.clientX; y = next.clientY; detach = next.altKey;
      flush(true);
    }
    /** @param next - Alt/Option changes the preview even when the pointer is stationary. */
    function modifier(next: KeyboardEvent): void {
      if (next.key !== "Alt" || detach === next.altKey) return;
      detach = next.altKey;
      if (dragging && mode === "drag") { next.preventDefault(); flush(false); }
    }
    /** @param next - Release or lost capture. Commits the last reliable coordinates. */
    function up(next: PointerEvent): void {
      if (next.pointerId !== event.pointerId) return;
      if (next.type === "pointerup") { x = next.clientX; y = next.clientY; detach = next.altKey; }
      flush(false); cleanup();
      if (!dragging && clearOnClick) setMindMapSelection(instance, []);
      const location = mindMapDropLocation(destination);
      if (location && !locked()) {
        void options.drop({ ...location, moves: rootHits.map(item => ({ id: item.id,
          position: { x: item.x + (x - startX) / startView.scale - main.x, y: item.y + (y - startY) / startView.scale - main.y },
          side: item.node.dir === "left" ? "left" : "right" })) }).catch(options.report);
      }
    }
    window.addEventListener("pointermove", move, { signal: gesture.signal });
    window.addEventListener("pointerup", up, { signal: gesture.signal });
    window.addEventListener("pointercancel", cancel, { signal: gesture.signal });
    if (mode === "drag") {
      window.addEventListener("keydown", modifier, { capture: true, signal: gesture.signal });
      window.addEventListener("keyup", modifier, { capture: true, signal: gesture.signal });
    }
    // Releasing outside the browser window can report the lost capture before the release itself;
    // it ends the gesture at its last position like a release, so a quick drag is never undone.
    mount.addEventListener("lostpointercapture", up, { signal: gesture.signal });
    window.addEventListener("blur", cancel, { signal: gesture.signal });
  }
  /** @param event - Prevents the click following a completed drag from clearing selection. */
  function click(event: MouseEvent): void {
    if ((locked() && !(event.target as Element).closest("[contenteditable]")) || suppressClick) {
      suppressClick = false; event.preventDefault(); event.stopImmediatePropagation();
    }
  }
  /** @param event - Empty-space double click creates a free topic at the pointer. */
  function doubleClick(event: MouseEvent): void {
    if (suppressDoubleClick) {
      suppressDoubleClick = false; event.preventDefault(); event.stopImmediatePropagation(); return;
    }
    if ((event.target as Element).closest("[contenteditable]")) return;
    if (locked()) { event.preventDefault(); event.stopImmediatePropagation(); return; }
    if ((event.target as Element).closest(".smm-node,[data-qk-mind-annotation-hit]")) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const rect = mount.getBoundingClientRect(), { scale, x, y } = instance.view, root = instance.renderer.root;
    void options.add({ x: (event.clientX - rect.left - x) / scale - root.left,
      y: (event.clientY - rect.top - y) / scale - root.top }).catch(options.report);
  }
  mount.addEventListener("pointerdown", down, { capture: true, signal: abort.signal });
  mount.addEventListener("click", click, { capture: true, signal: abort.signal });
  mount.addEventListener("dblclick", doubleClick, { capture: true, signal: abort.signal });
  mount.addEventListener("keydown", event => { if (event.key === "Escape") cancel(); }, { capture: true, signal: abort.signal });
  /** @param held - Whether Space is down outside text editing; shows the hand cursor like design tools. */
  function holdSpace(held: boolean): void {
    if (space === held) return;
    space = held;
    if (!cancelCurrent) mount.style.cursor = idleCursor();
  }
  // Window capture: the surface's own key handling stops keys before mount listeners run.
  window.addEventListener("keydown", (event) => {
    if (event.key !== " " || event.ctrlKey || event.metaKey || event.altKey || !mount.contains(event.target as Node)) return;
    if (isMindMapTextTarget(event.target) || locked()) return;
    event.preventDefault(); holdSpace(true);
  }, { capture: true, signal: abort.signal });
  window.addEventListener("keyup", (event) => { if (event.key === " ") holdSpace(false); }, { signal: abort.signal });
  window.addEventListener("blur", () => holdSpace(false), { signal: abort.signal });
  /** A relayout invalidates topic previews and hit geometry, but not a pan of the view. */
  function relayout(): void { if (!panning) cancel(); }
  instance.on("node_tree_render_start", relayout);
  mount.style.cursor = idleCursor();
  return { cancel,
    /** Shows the idle cursor for the current read-only state. */
    refreshCursor(): void { if (!cancelCurrent) mount.style.cursor = idleCursor(); },
    /** @returns Whether a press is in progress; trackpad scrolling during it must not move or cancel anything. */
    active: () => !!cancelCurrent,
    /** Removes all gesture ownership before renderer disposal. */ dispose(): void {
    cancel(); abort.abort(); instance.off("node_tree_render_start", relayout);
  } };
}

/** @param node - Candidate root. @param selected - Current selection. @returns Whether a selected ancestor already owns this subtree. */
function belongsToMindMapSelectionParent(node: SimpleNode, selected: ReadonlySet<SimpleNode>): boolean {
  return node.parent ? belongsToMindMapSelection(node.parent, selected) : false;
}
