import type { WorkbookChart } from "../chart/types";
import type { WorkbookFloatingShape } from "../shape/types";
import type { WorkbookFloatingPicture, WorkbookLayeredDrawing } from "./types";

/** @param charts - Chart definitions in the workbook's order.
 * @param pictures - Floating pictures. @param shapes - Shapes and connectors.
 * @returns The editable drawings in native paint order within each sheet. */
export function orderWorkbookDrawings(charts: Iterable<WorkbookChart>, pictures: Iterable<WorkbookFloatingPicture>,
  shapes: Iterable<WorkbookFloatingShape>): WorkbookLayeredDrawing[] {
  const entries: WorkbookLayeredDrawing[] = [];
  const chartIndexes = new Map<string, number>();
  for (const value of charts) {
    const { sheetId } = value.anchor;
    const index = chartIndexes.get(sheetId) ?? 0;
    entries.push({ kind: "chart", value, order: value.order ?? index });
    chartIndexes.set(sheetId, index + 1);
  }
  for (const value of pictures) entries.push({ kind: "picture", value, order: value.order });
  for (const value of shapes) entries.push({ kind: "shape", value, order: value.order });
  return entries.sort((before, after) => before.order - after.order);
}
