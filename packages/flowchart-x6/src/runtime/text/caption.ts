import { readNode } from "../../codec/read";
import type { FlowRuntime, FlowTextInput } from "../types";

/**
 * Opens the caption of a shape the author just created, after the creating gesture's click has been dispatched,
 * so typing replaces the placeholder text at once. Shapes without a caption, and graphs that became read-only or
 * lost the shape in the meantime, are left alone.
 * @param runtime - Graph lifetime and permissions.
 * @param text - Native caption input.
 * @param id - New shape identity.
 */
export function openCaption(runtime: FlowRuntime, text: FlowTextInput, id: string): void {
  setTimeout(() => {
    if (runtime.destroyed || runtime.readOnly || runtime.presenting) return;
    const cell = runtime.graph.getCellById(id);
    if (!cell?.isNode() || !readNode(cell).text) return;
    try { text.open(id); } catch { /* 另一个输入已占用文字编辑时保持选中即可 */ }
  });
}
