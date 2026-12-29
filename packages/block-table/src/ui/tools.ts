import type { Editor, QuireMountedTableChromeModel } from "@quirekit/core";
import { distributeBlockTable } from "../chrome/distribute";
import { measureBlockTable } from "../chrome/geometry";
import { executeTableAction } from "./actions";
import type { BlockTableAction, BlockTableTarget, BlockTableToolbarContext } from "./types";

/**
 * @param editor - Current command owner.
 * @param target - Cell range captured for the color picker.
 * @param color - Opaque RGB value or null to remove the fill.
 * @returns Whether the captured table accepted the change.
 */
export function applyBlockTableFill(editor: Editor, target: BlockTableTarget, color: string | null): boolean {
  if (!editor.isEditable || editor.state.doc !== target.doc || (color !== null && !/^#[\da-f]{6}$/i.test(color))) return false;
  return editor.commands.setWordTableCellAttrs({ tablePos: target.tablePos, ...target.rect,
    attrs: { shading: color ? { fill: color.slice(1).toUpperCase(), pattern: "clear", color: "auto" } : null } });
}

/**
 * @param editor - Current command owner.
 * @param target - Captured table identity.
 * @param value - Selected product action.
 * @param model - Existing chrome measurements, when available.
 * @returns Whether the operation succeeded.
 */
export function executeBlockTableTool(editor: Editor, target: BlockTableTarget, value: string,
  model?: QuireMountedTableChromeModel | null): boolean {
  if (!editor.isEditable || editor.state.doc !== target.doc) return false;
  if (value === "distributeRows" || value === "distributeColumns") {
    const geometry = model ?? measureBlockTable(editor, target);
    return !!geometry && distributeBlockTable(editor, target, geometry, value === "distributeRows" ? "row" : "column");
  }
  return executeTableAction(editor, target, value as BlockTableAction);
}

/**
 * @param context - Toolbar renderer's captured table and command owner.
 * @param recent - Existing session color history.
 * @param color - Selected opaque RGB or null to clear cell shading.
 * @returns Updated recent colors on commit. Failed or reset selections retain the history.
 */
export function commitBlockTableFill({ editor, target }: BlockTableToolbarContext, recent: string[], color: string | null): string[] {
  if (!applyBlockTableFill(editor, target, color)) return recent;
  editor.commands.focus();
  return color ? [color, ...recent.filter(item => item !== color)].slice(0, 8) : recent;
}
