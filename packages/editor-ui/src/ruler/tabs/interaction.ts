import { editorRulerPixelsToUnits } from "../geometry";
import type { EditorRulerTabDrag, EditorRulerTabInteraction, EditorRulerTabInteractionOptions, EditorRulerTabStop, EditorRulerTabsView } from "./types";

/** Vertical distance from the track beyond which releasing a dragged stop removes it, in CSS pixels. */
const removalDistance = 18;

/**
 * Binds Word's tab gestures: clicking the track adds a stop of the selected kind, dragging a stop moves it, dragging it
 * off the ruler removes it, and double-clicking a stop opens the host dialog. Each gesture commits once; Escape and
 * pointer cancellation discard a drag.
 * @param track - Ruler track. @param view - Tab DOM. @param options - Readers, snapping, commit and projection.
 * @returns Interaction lifecycle and current preview.
 */
export function createEditorRulerTabInteraction(track: HTMLElement, view: EditorRulerTabsView, options: EditorRulerTabInteractionOptions): EditorRulerTabInteraction {
  let drag: EditorRulerTabDrag | undefined;
  const window = track.ownerDocument.defaultView;
  /** @param event - Pointer. @returns Page-relative position under it, or undefined without geometry. */
  const positionOf = (event: PointerEvent | MouseEvent) => {
    const geometry = options.readGeometry(), rect = track.getBoundingClientRect();
    if (!geometry) return undefined;
    const raw = editorRulerPixelsToUnits(Math.min(Math.max(event.clientX - rect.left, 0), rect.width), rect.width, geometry.pageWidth);
    return Math.min(Math.max(options.snap(raw, event.altKey), geometry.start), geometry.end);
  };
  /** @param stops - Stops. @returns The same stops in position order. */
  const ordered = (stops: readonly EditorRulerTabStop[]) => [...stops].sort((a, b) => a.position - b.position);
  /** @param event - Press on the track: adds a stop where the track itself, not a control, was pressed. */
  function add(event: PointerEvent): void {
    const stops = options.readStops(), geometry = options.readGeometry();
    if (event.button !== 0 || !stops || !geometry || (event.target as Element).closest("button")) return;
    const position = positionOf(event);
    if (position === undefined || position <= geometry.start || position >= geometry.end) return;
    event.preventDefault();
    if (stops.some(stop => Math.abs(stop.position - position) < 1e-6)) return;
    options.commit(ordered([...stops, { position, alignment: options.readSelected() }]));
  }
  /** @param event - Press on a stop marker. */
  function start(event: PointerEvent): void {
    const marker = (event.target as Element).closest<HTMLButtonElement>("[data-ruler-tab-index]"), stops = options.readStops();
    if (event.button !== 0 || !marker || !stops) return;
    event.preventDefault(); event.stopPropagation();
    marker.setPointerCapture(event.pointerId);
    drag = { pointerId: event.pointerId, index: Number(marker.dataset.rulerTabIndex), preview: stops, removing: false };
    marker.dataset.rulerDragging = "true";
  }
  /** @param event - Captured movement. */
  function move(event: PointerEvent): void {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const position = positionOf(event), rect = track.getBoundingClientRect();
    if (position === undefined) return;
    drag.removing = event.clientY < rect.top - removalDistance || event.clientY > rect.bottom + removalDistance;
    drag.preview = drag.preview.map((stop, index) => index === drag!.index ? { ...stop, position } : stop);
    view.markers[drag.index]?.toggleAttribute("data-ruler-tab-removing", drag.removing);
    options.render();
  }
  /** @param event - Captured release. */
  function finish(event: PointerEvent): void {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const completed = drag;
    end();
    const moved = completed.preview[completed.index]!, original = options.readStops()?.[completed.index];
    if (completed.removing) options.commit(completed.preview.filter((_, index) => index !== completed.index));
    else if (original && Math.abs(original.position - moved.position) > 1e-6) {
      // A stop dropped onto another replaces it.
      options.commit(ordered(completed.preview.filter((stop, index) => index === completed.index || Math.abs(stop.position - moved.position) > 1e-6)));
    }
    options.render();
  }
  /** Clears drag feedback. */
  function end(): void {
    for (const marker of view.markers) { delete marker.dataset.rulerDragging; marker.removeAttribute("data-ruler-tab-removing"); }
    drag = undefined;
  }
  /** @param event - Double click on a stop marker. */
  function open(event: MouseEvent): void {
    const marker = (event.target as Element).closest<HTMLButtonElement>("[data-ruler-tab-index]");
    if (marker) { event.preventDefault(); options.openDialog(Number(marker.dataset.rulerTabIndex)); }
  }
  const cancelKey = (event: KeyboardEvent) => { if (event.key === "Escape" && drag) { end(); options.render(); event.preventDefault(); } };
  const cancelPointer = (event: PointerEvent) => { if (drag && event.pointerId === drag.pointerId) { end(); options.render(); } };
  const cycle = () => options.cycleSelected();
  track.addEventListener("pointerdown", add);
  view.layer.addEventListener("pointerdown", start);
  view.layer.addEventListener("dblclick", open);
  view.selector.addEventListener("click", cycle);
  window?.addEventListener("pointermove", move);
  window?.addEventListener("pointerup", finish);
  window?.addEventListener("pointercancel", cancelPointer);
  window?.addEventListener("keydown", cancelKey);
  return {
    get preview() { return drag; },
    cancel() { if (!drag) return false; end(); options.render(); return true; },
    destroy() {
      track.removeEventListener("pointerdown", add);
      view.layer.removeEventListener("pointerdown", start);
      view.layer.removeEventListener("dblclick", open);
      view.selector.removeEventListener("click", cycle);
      window?.removeEventListener("pointermove", move);
      window?.removeEventListener("pointerup", finish);
      window?.removeEventListener("pointercancel", cancelPointer);
      window?.removeEventListener("keydown", cancelKey);
    }
  };
}
