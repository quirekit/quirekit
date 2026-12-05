import { selectWorkbookDrawingLayers, workbookDrawingLayers } from "../../../presentation/drawing/group/stack";
import type { WorkbookDrawingLayer } from "../../../presentation/drawing/group/types";
import type { WorkbookDrawingLayerDirection, WorkbookDrawingLayerEdit } from "../../../presentation/drawing/types";
import type { WorkbookDraftModel } from "../../draft/types";
import { workbookDraftDrawingStack, writeWorkbookDrawingStack } from "./stack";

/** @param stack - Current worksheet layers, back to front. @param selected - Identities being repositioned.
 * @param direction - Desired operation. @returns Reordered layers with both relative orders preserved. */
function rearrange(stack: readonly WorkbookDrawingLayer[], selected: ReadonlySet<string>, direction: WorkbookDrawingLayerDirection) {
  /** @param entry - One drawing slot. @returns Whether it belongs to the selection. */
  const picked = (entry: WorkbookDrawingLayer) => selected.has(entry.id);
  if (direction === "front" || direction === "back") {
    const members = stack.filter(picked), others = stack.filter(entry => !picked(entry));
    return direction === "front" ? [...others, ...members] : [...members, ...others];
  }
  const result = [...stack], step = direction === "forward" ? 1 : -1;
  // Traverse from the leading end so each selected member passes at most one unselected layer.
  for (let index = step > 0 ? stack.length - 2 : 1; index >= 0 && index < stack.length; index -= step) {
    const neighbor = result[index + step], entry = result[index]!;
    if (neighbor && picked(entry) && !picked(neighbor)) {
      result[index] = neighbor;
      result[index + step] = entry;
    }
  }
  return result;
}

/** @param model - Candidate workbook drawing collections. @param sheetId - Owning worksheet.
 * @param edit - Specific objects and direction of their layer change. */
export function applyWorkbookDrawingLayers(model: WorkbookDraftModel, sheetId: string, edit: WorkbookDrawingLayerEdit): void {
  const stack = workbookDraftDrawingStack(model, sheetId);
  const layers = workbookDrawingLayers(stack);
  const selected = new Set(selectWorkbookDrawingLayers(layers, edit.ids).map(layer => layer.id));
  const next = rearrange(layers, selected, edit.direction).flatMap(layer => layer.members);
  writeWorkbookDrawingStack(model, stack, next);
}
