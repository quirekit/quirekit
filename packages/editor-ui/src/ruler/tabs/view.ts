import { editorRulerClass } from "../class-names";
import { setEditorRulerControlLabel } from "../dom";
import type { EditorRulerAppearance } from "../types";
import type { EditorRulerTabAlignment, EditorRulerTabsInput, EditorRulerTabsView } from "./types";

/** Word-style marks of each stop kind, drawn in a 10 × 10 box with the stop position at x = 5. */
const marks: Record<EditorRulerTabAlignment, string> = {
  left: "M5 1v8h5", center: "M5 1v8M1 9h8", right: "M5 1v8H0", decimal: "M5 1v8M1 9h8M8 5.5h.01", bar: "M5 0v10"
};

/** @param kind - Stop kind. @returns Inline SVG of its mark. */
function mark(kind: EditorRulerTabAlignment): string {
  return `<svg viewBox="0 0 10 10" aria-hidden="true"><path d="${marks[kind]}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>`;
}

/**
 * Creates the tab stop DOM inside a ruler track: the kind selector at the track's left end and a layer for markers.
 * @param track - Ruler track. @param appearance - Host naming. @returns Tab DOM.
 */
export function createEditorRulerTabsView(track: HTMLElement, appearance: EditorRulerAppearance): EditorRulerTabsView {
  const document = track.ownerDocument, selector = document.createElement("button"), layer = document.createElement("span");
  selector.type = "button";
  selector.className = editorRulerClass("tab-selector", appearance);
  layer.className = editorRulerClass("tabs", appearance);
  track.append(layer, selector);
  const view: EditorRulerTabsView & { markers: HTMLButtonElement[] } = { selector, layer, markers: [], destroy() { selector.remove(); layer.remove(); } };
  return view;
}

/**
 * Projects stops, default ticks and the selector. Markers are rebuilt only when the number of stops changes.
 * @param view - Tab DOM. @param input - Stops, defaults and copy. @param appearance - Host naming.
 */
export function renderEditorRulerTabs(view: EditorRulerTabsView, input: EditorRulerTabsInput, appearance: EditorRulerAppearance): void {
  const scale = input.pageWidthPixels / input.pageWidth, stops = input.stops ?? [], markers = view.markers as HTMLButtonElement[];
  view.selector.innerHTML = mark(input.selected);
  view.selector.dataset.rulerTabKind = input.selected;
  setEditorRulerControlLabel(view.selector, input.labels.selector);
  while (markers.length > stops.length) markers.pop()!.remove();
  while (markers.length < stops.length) {
    const marker = view.layer.ownerDocument.createElement("button");
    marker.type = "button";
    marker.className = editorRulerClass("tab", appearance);
    marker.dataset.rulerTabIndex = String(markers.length);
    view.layer.append(marker); markers.push(marker);
  }
  stops.forEach((stop, index) => {
    const marker = markers[index]!;
    if (marker.dataset.rulerTabKind !== stop.alignment) { marker.innerHTML = mark(stop.alignment); marker.dataset.rulerTabKind = stop.alignment; }
    marker.style.left = `${stop.position * scale}px`;
    setEditorRulerControlLabel(marker, input.labels.stop(stop));
  });
  // Default stops are faint ticks along the bottom edge.
  const ticks = [...view.layer.querySelectorAll<HTMLElement>(":scope > [data-ruler-tab-default]")];
  while (ticks.length > (input.stops ? input.defaults.length : 0)) ticks.pop()!.remove();
  while (ticks.length < (input.stops ? input.defaults.length : 0)) {
    const tick = view.layer.ownerDocument.createElement("span");
    tick.className = editorRulerClass("tab-default", appearance);
    tick.dataset.rulerTabDefault = "";
    view.layer.append(tick); ticks.push(tick);
  }
  ticks.forEach((tick, index) => { tick.style.left = `${input.defaults[index]! * scale}px`; });
}
