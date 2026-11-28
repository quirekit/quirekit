import { editorRulerClass } from "./class-names";
import { createEditorRulerIndentHandle, createEditorRulerMarginHandle, setEditorRulerControlLabel } from "./dom";
import { createEditorRulerScale, renderEditorRulerScale } from "./scale";
import { createEditorRulerTooltipController } from "./tooltip";
import type { EditorRulerView, EditorRulerViewHosts, EditorRulerViewInput } from "./view-types";
import type { EditorRulerAppearance, EditorRulerParagraphSurfaceHandleKind } from "./types";

/**
 * Creates the ruler DOM without owning document changes or pointer state: a page-wide track with margin shades,
 * the tick scale, margin handles and paragraph markers, a unit switch beside it and a drag guide in the root.
 * @param hosts - Ruler host and positioning root. @param appearance - Host naming and icons.
 * @returns Stable ruler DOM.
 */
export function createEditorRulerView(hosts: EditorRulerViewHosts, appearance: EditorRulerAppearance): EditorRulerView {
  const document = hosts.host.ownerDocument, element = (tag: string, name: string) => {
    const node = document.createElement(tag);
    node.className = name.split(" ").map(part => editorRulerClass(part, appearance)).join(" ");
    return node;
  };
  const track = element("div", "track"), leftShade = element("span", "margin margin--left"), rightShade = element("span", "margin margin--right");
  const leftMarginHandle = createEditorRulerMarginHandle(document, "left", appearance), rightMarginHandle = createEditorRulerMarginHandle(document, "right", appearance);
  const paragraphHandles = { "first-line": createEditorRulerIndentHandle(document, "first-line", appearance),
    start: createEditorRulerIndentHandle(document, "start", appearance), end: createEditorRulerIndentHandle(document, "end", appearance) };
  const unitButton = element("button", "unit") as HTMLButtonElement, scale = createEditorRulerScale(document, appearance), guide = element("span", "guide");
  unitButton.type = "button";
  guide.hidden = true;
  // Nothing is drawn before a page is projected, so the unprojected parts never collect at the host's corner.
  track.hidden = true;
  unitButton.hidden = true;
  track.append(leftShade, rightShade, scale.root, leftMarginHandle, rightMarginHandle, ...Object.values(paragraphHandles));
  hosts.host.append(unitButton, track);
  hosts.root.append(guide);
  const tooltip = createEditorRulerTooltipController({ root: hosts.root, track, appearance,
    targets: [leftMarginHandle, rightMarginHandle, ...Object.values(paragraphHandles), unitButton] });
  return { track, leftShade, rightShade, scale, leftMarginHandle, rightMarginHandle, paragraphHandles, unitButton, tooltip, guide,
    destroy() { tooltip.destroy(); guide.remove(); unitButton.remove(); track.remove(); } };
}

/**
 * Projects page, margins, paragraph markers and copy into the ruler DOM.
 * The track spans the physical page; every horizontal position is page units times the rendered scale.
 * @param view - Stable ruler DOM. @param input - Rendered page box, geometry, copy and scroll state.
 * @param appearance - Host naming.
 */
export function renderEditorRulerView(view: EditorRulerView, input: EditorRulerViewInput, appearance: Pick<EditorRulerAppearance, "legacyClassPrefix">): void {
  const hostRect = input.host.getBoundingClientRect(), pageLeft = input.pageRect.x - hostRect.left;
  const pixelsPerUnit = input.pageRect.width / input.pageWidth, left = input.margins.left * pixelsPerUnit, right = input.margins.right * pixelsPerUnit;
  view.track.hidden = false;
  view.unitButton.hidden = false;
  view.track.style.left = `${pageLeft}px`;
  view.track.style.width = `${input.pageRect.width}px`;
  view.unitButton.style.left = `${Math.max(4 - input.scrollLeft, pageLeft - 42)}px`;
  renderEditorRulerScale(view.scale, { pageWidthPixels: input.pageRect.width, pageWidth: input.pageWidth, left: input.margins.left,
    unit: input.unit, characterPitch: input.characterPitch, unitsPerCentimeter: input.unitsPerCentimeter }, appearance);
  view.leftShade.style.width = `${left}px`;
  view.rightShade.style.width = `${right}px`;
  view.leftMarginHandle.style.left = `${left}px`;
  view.rightMarginHandle.style.left = `${input.pageRect.width - right}px`;
  setEditorRulerControlLabel(view.leftMarginHandle, input.labels.left);
  setEditorRulerControlLabel(view.rightMarginHandle, input.labels.right);
  view.unitButton.textContent = input.labels.unit;
  setEditorRulerControlLabel(view.unitButton, input.labels.unitAction);
  // Paragraph markers appear only for a paragraph context outside tables.
  const paragraph = input.paragraph;
  for (const handle of Object.values(view.paragraphHandles)) handle.hidden = !paragraph;
  if (paragraph) {
    for (const [kind, handle] of Object.entries(view.paragraphHandles) as [EditorRulerParagraphSurfaceHandleKind, HTMLButtonElement][]) {
      handle.style.left = `${paragraph.positions[kind === "first-line" ? "firstLine" : kind] * pixelsPerUnit}px`;
      handle.dataset.mixed = paragraph.mixed ? "true" : "false";
      setEditorRulerControlLabel(handle, paragraph.labels[kind]);
    }
  }
  const rootRect = input.root.getBoundingClientRect(), viewportRect = input.viewport.getBoundingClientRect();
  view.guide.style.top = `${hostRect.bottom - rootRect.top}px`;
  view.guide.style.bottom = `${rootRect.bottom - viewportRect.bottom}px`;
  view.tooltip.refresh();
}
