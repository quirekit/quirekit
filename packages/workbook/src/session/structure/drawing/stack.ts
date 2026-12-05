import { orderWorkbookDrawings } from "../../../presentation/drawing/stack";
import type { WorkbookLayeredDrawing } from "../../../presentation/drawing/types";
import type { WorkbookDraftModel } from "../../draft/types";

/** @param model - Candidate drawing collections. @param sheetId - Owning worksheet. @returns Drawings in the current native slots. */
export function workbookDraftDrawingStack(model: WorkbookDraftModel, sheetId: string): WorkbookLayeredDrawing[] {
  const { charts, pictures, shapes } = model;
  return orderWorkbookDrawings(charts.values(), pictures.values(), shapes.values()).filter(entry => entry.value.anchor.sheetId === sheetId);
}

/** @param model - Authorized drawing planners. @param before - Original native slots. @param after - Members in their next stack order. */
export function writeWorkbookDrawingStack(model: WorkbookDraftModel, before: readonly WorkbookLayeredDrawing[],
  after: readonly WorkbookLayeredDrawing[]): void {
  if (after.every((entry, index) => entry === before[index])) return;
  const originals = new Map(before.map(entry => [entry.value.id, entry]));
  const unique = before.every((entry, index) => !index || entry.order !== before[index - 1]!.order);
  for (const [index, entry] of after.entries()) {
    const prior = originals.get(entry.value.id)!;
    // Reuse existing slots unless legacy duplicates need a deterministic, unique order.
    const order = unique ? before[index]!.order : index;
    if (entry === prior && order === entry.order && (unique || order === entry.value.order)) continue;
    if (entry.kind === "chart") model.charts.reorder(entry.value, order);
    else if (entry.kind === "picture" && prior.kind === "picture") model.pictures.replace(prior.value, { ...entry.value, order });
    else if (entry.kind === "shape" && prior.kind === "shape") model.shapes.transfer({ ...entry.value, order }, prior.value);
  }
}
