import type { Editor, QuireMountedTableChromeFragment } from "@quirekit/core";
import { createEditorUITableRailBackground, type EditorUITableAxis } from "@quirekit/editor-ui/controls";
import { tableBarSelected } from "./selection";
import type { BlockTableTarget } from "../ui/types";

/**
 * @param editor - Owning session.
 * @param target - Current cell or range.
 * @param value - Projected scroll fragment.
 * @param selectionOwned - Highlight a real selection differently from pointer hover.
 * @returns Canonical axis state and paints for both adapters.
 */
export function blockTableRails(editor: Editor, target: BlockTableTarget, value: QuireMountedTableChromeFragment, selectionOwned: boolean) {
  /** @param mode - Control kind. @param index - Source index. @returns Canonical structural coverage. */
  function selected(mode: EditorUITableAxis | "table", index?: number): boolean { return tableBarSelected(editor, target, mode, index); }
  /** @param axis - Axis. @param index - Source index. @returns Whether current cell crosses this track. */
  function current(axis: EditorUITableAxis, index?: number): boolean {
   const rect = target.rect, start = axis === "row" ? rect.startRow : rect.startColumn, span = axis === "row" ? rect.rowSpan : rect.columnSpan;
   return index !== undefined && index >= start && index < start + span;
  }
  /** @param axis - Axis. @returns Shared gradient using canonical source coverage. */
  function background(axis: EditorUITableAxis): string {

   return createEditorUITableRailBackground(axis === "row" ? value.rows : value.columns, axis, axis === "row" ? value.tableRect.top : value.tableRect.left,
   index => selected(axis, index) ? "selected" : current(axis, index) ? selectionOwned ? "current" : "hover" : "idle");
  }
  return { selected,current,background };
}
