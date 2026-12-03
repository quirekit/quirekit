import { expandedWorkbookPivotFieldCount } from "../axis";
import { planWorkbookPivot } from "../plan";
import type { WorkbookPivotTable } from "../types";
import type { WorkbookPivotExpansionPoint } from "./types";

const byTable = new WeakMap<WorkbookPivotTable, readonly WorkbookPivotExpansionPoint[]>();

/** @param table - Immutable published report. @returns Expansion actions at its displayed labels. */
export function readWorkbookPivotExpansionPoints(table: WorkbookPivotTable): readonly WorkbookPivotExpansionPoint[] {
  const existing = byTable.get(table);
  if (existing) return existing;
  if (expandedWorkbookPivotFieldCount(table, table.rowFields) < 2
    && expandedWorkbookPivotFieldCount(table, table.columnFields) < 2) return [];
  const { sheetId, startRow: row, startColumn: column } = table.output;
  const points = planWorkbookPivot(table.cache, table, { sheetId, row, column }).expansionPoints;
  byTable.set(table, points);
  return points;
}

/** @param source - Report object before validation. @param target - Validated report at the same location. */
export function copyWorkbookPivotExpansionPoints(source: WorkbookPivotTable, target: WorkbookPivotTable): void {
  const points = byTable.get(source);
  if (points) byTable.set(target, points);
}

/** @param table - New committed report. @param points - Expansion actions from its already calculated result. */
export function rememberWorkbookPivotExpansionPoints(table: WorkbookPivotTable, points: readonly WorkbookPivotExpansionPoint[]): void {
  byTable.set(table, points);
}
