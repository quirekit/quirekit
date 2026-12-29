import type { FlowchartEditor, FlowchartEditorState } from "@quirekit/flowchart-x6";
import { canReplaceFlowchartShape, type FlowchartShape } from "@quirekit/flowchart";
import { flowEditorText } from "../locale/resolve";
import { flowShapeGroups } from "./shapes";

const foldedKey = "quirekit:flow-editor:palette-folded";

/** @returns A viewer preference independent of the source. */
export function readFlowPaletteFold(): boolean {
  try { return window.localStorage.getItem(foldedKey) === "1"; } catch { return false; }
}

/** @param value - The new palette state. Unavailable storage only forgets the preference. */
export function saveFlowPaletteFold(value: boolean): void {
  try { window.localStorage.setItem(foldedKey, value ? "1" : "0"); } catch { /* Session preference still applies. */ }
}

/** @param locale - Current language. @param query - User search including protocol shape IDs.
 * @param replace - Offer only ordinary interchangeable silhouettes. @returns Matching groups in canonical order. */
export function flowPaletteGroups(locale: string, query: string, replace = false) {
  const search = query.trim().toLocaleLowerCase();
  if (!replace && !search) return flowShapeGroups;
  return flowShapeGroups.map(group => ({ ...group, shapes: group.shapes.filter(item =>
    (!replace || canReplaceFlowchartShape(item.shape))
    && [flowEditorText(locale, item.label), item.label, item.shape].join(" ").toLocaleLowerCase().includes(search))
  })).filter(group => group.shapes.length);
}

/** @param state - Small viewport projection. @returns Grid with a stable visual step at arbitrary zoom. */
export function flowGridStyle(state: Pick<FlowchartEditorState, "scale" | "x" | "y">) {
  const step = 24 * state.scale * 2 ** Math.ceil(Math.log2(1 / state.scale));
  return { backgroundSize: step + "px " + step + "px", backgroundPosition: state.x + "px " + state.y + "px" };
}

/** @param editor - Current owner. @param shape - Canonical shape identity.
 * @param compact - Touch insertion preserves the canvas until the user explicitly edits the label. */
export function insertFlowShape(editor: FlowchartEditor, shape: FlowchartShape, compact: boolean): void {
  editor.addNode(shape);
  if (!compact) { editor.focus(); editor.execute("edit-text"); }
}
