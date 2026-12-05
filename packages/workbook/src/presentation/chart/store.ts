import { validate as validateUuid } from "uuid";
import { WorkbookError } from "../../model/error";
import type { WorkbookSnapshot } from "../../model/types";
import { copyWorkbookChart, maximumWorkbookCharts, workbookChartDataRanges } from "./model";
import type { WorkbookChart, WorkbookChartChange } from "./types";

/** @param charts - Published charts. @param changes - Journal patch in any order. @returns Charts in their exact successor order. */
export function applyWorkbookChartChanges(charts: readonly WorkbookChart[], changes: readonly WorkbookChartChange[]): WorkbookChart[] {
  const ids = new Set(changes.map(change => change.id));
  const next = charts.filter(chart => !ids.has(chart.id));
  const ordered = changes.filter(change => change.after).sort((left, right) => left.afterIndex! - right.afterIndex!);
  for (const { after, afterIndex } of ordered) next.splice(afterIndex!, 0, after!);
  return next;
}

/** @param initial - Published workbook checkpoint. @returns Chart identity and ordered objects for the current revision. */
export function createWorkbookChartStore(initial: WorkbookSnapshot) {
  const liveSheets = new Set(initial.sheets.map(sheet => sheet.id));
  const reserved = new Set<string>();
  for (const id of initial.retiredChartIds ?? []) {
    if (!validateUuid(id)) throw new WorkbookError("invalid-input", "A retired chart identity must be a UUID.");
    reserved.add(id.toLowerCase());
  }
  const initialCharts = (initial.charts ?? []).map(copyWorkbookChart);
  if (initialCharts.length > maximumWorkbookCharts) throw new WorkbookError("resource-limit", "The workbook contains too many editable charts.");
  for (const chart of initialCharts) {
    if (reserved.has(chart.id)) throw new WorkbookError("invalid-input", "The workbook contains duplicated chart identities.");
    if (!liveSheets.has(chart.anchor.sheetId) || workbookChartDataRanges(chart).some(range => !liveSheets.has(range.sheetId))) {
      throw new WorkbookError("invalid-input", "A chart refers to a worksheet that does not exist.");
    }
    reserved.add(chart.id);
  }
  let charts: readonly WorkbookChart[] = Object.freeze(initialCharts);
  return {
    /** @returns Immutable list of chart objects in painting order. */
    list(): readonly WorkbookChart[] { return charts; },
    /** @returns All allocated chart IDs, including charts that have since been removed. */
    identities: () => reserved.values(),
    /** @param id - Proposed chart identity. @returns Whether it has been allocated. */
    has(id: string): boolean { return reserved.has(id); },
    /** @param changes - Exact prepared patch on this revision. */
    apply(changes: readonly WorkbookChartChange[]): void {
      charts = Object.freeze(applyWorkbookChartChanges(charts, changes));
      for (const { id, after } of changes) if (after) reserved.add(id);
    },
    /** @param snapshot - Workbook inputs at this revision. @returns Snapshot including charts and retired identities. */
    checkpoint(snapshot: WorkbookSnapshot): WorkbookSnapshot {
      if (!reserved.size) return snapshot;
      const current = new Set(charts.map(chart => chart.id));
      const retired = [...reserved].filter(id => !current.has(id));
      return { ...snapshot, ...(charts.length && { charts }), ...(retired.length && { retiredChartIds: retired }) };
    }
  };
}
