import { formatWorkbookRange } from "../../model/range";
import { mapWorkbookAddress, mapWorkbookRange } from "../../structure/map";
import type { WorkbookAxisSplice } from "../../structure/types";
import { workbookDashboardRange } from "./model";
import type { WorkbookDashboardDataComponent, WorkbookDashboardMeasure } from "./types";

/** @param component - A tile bound to the affected worksheet.
 * @param splice - Whole-axis insertion or deletion.
 * @returns The source rectangle and derived field offsets, or an unbound card after removing a required field. */
export function relocateWorkbookDashboardComponent(component: WorkbookDashboardDataComponent, splice: WorkbookAxisSplice): WorkbookDashboardDataComponent {
  const binding = component.source;
  if (!binding || binding.sheetId !== splice.sheetId) return component;
  const range = workbookDashboardRange(binding);
  const moved = mapWorkbookRange(range, splice);
  const rows = binding.fieldsBy === "rows";
  const fieldAxis = rows ? "row" : "column";
  const fieldStart = rows ? "startRow" : "startColumn";
  const recordAxis = rows ? "column" : "row";
  const heading = mapWorkbookAddress({ sheetId: range.sheetId, row: range.startRow, column: range.startColumn }, splice);
  if (!moved || splice.axis === recordAxis && (!heading || (rows ? moved.endColumn === moved.startColumn : moved.endRow === moved.startRow))) {
    return { ...component, source: null };
  }

  /** @param index - A field index in the original binding. @returns The index in the new rectangle, or null if deleted. */
  function field(index: number): number | null {
    if (splice.axis !== fieldAxis) return index;
    const point = mapWorkbookAddress({ sheetId: range.sheetId, row: range.startRow + (rows ? index : 0),
      column: range.startColumn + (rows ? 0 : index) }, splice);
    return point === null ? null : point[fieldAxis] - moved![fieldStart];
  }

  /** @param item - Field or record aggregate. @returns The same measure rebound to its fields. */
  function measure(item: WorkbookDashboardMeasure): WorkbookDashboardMeasure | null {
    if (item.kind === "records") return item;
    const index = field(item.field);
    return index === null ? null : { ...item, field: index };
  }

  const source = { ...binding, range: formatWorkbookRange(moved) };
  if (component.kind === "metric") {
    const next = measure(component.measure);
    return next ? { ...component, source, measure: next } : { ...component, source: null };
  }
  const category = component.category === null ? null : field(component.category);
  const measures = component.measures.map(measure);
  if (component.category !== null && category === null || measures.some(item => item === null)) return { ...component, source: null };
  return { ...component, source, category, measures: measures as WorkbookDashboardMeasure[] };
}
