import { workbookPivotKey } from "../../data/pivot/cache";
import { compareWorkbookPivotMembers } from "../../data/pivot/field-settings/labels";
import { addWorkbookPivotStatistic, createWorkbookPivotStatistic, summarizeWorkbookPivotStatistic } from "../../data/pivot/statistics";
import { workbookDashboardFieldCount, workbookDashboardRange } from "./model";
import { maximumWorkbookDashboardPoints } from "./schema";
import type { WorkbookDashboard, WorkbookDashboardCard, WorkbookDashboardComponent, WorkbookDashboardContent, WorkbookDashboardMeasure,
  WorkbookDashboardReader, WorkbookDashboardSource, WorkbookDashboardValue } from "./types";

/** @param source - Rectangular source with headers. @param reader - Published worksheet values.
 * @returns Header labels and populated records within that range. */
export function readWorkbookDashboardRecords(source: WorkbookDashboardSource, reader: WorkbookDashboardReader) {
  const range = workbookDashboardRange(source);
  const rows = source.fieldsBy === "rows";
  const fieldCount = workbookDashboardFieldCount(range, rows);
  const recordCount = rows ? range.endColumn - range.startColumn : range.endRow - range.startRow;

  /** @param record - Offset along records, zero for the header. @param field - Offset along fields.
   * @returns Calculated scalar, or null for missing and excluded values. */
  function read(record: number, field: number): WorkbookDashboardValue {
    const address = { sheetId: range.sheetId, row: range.startRow + (rows ? field : record), column: range.startColumn + (rows ? record : field) };
    if (record && source.includeHidden !== true && reader.hidden?.(address)) return null;
    const { result } = reader.read(address);
    return result.status === "value" && result.value !== "" ? result.value : null;
  }

  const headers = Array.from({ length: fieldCount }, (_, field) => String(read(0, field) ?? "字段 " + (field + 1)));
  const records: WorkbookDashboardValue[][] = [];
  for (let offset = 1; offset <= recordCount; offset++) {
    const record = Array.from({ length: fieldCount }, (_, field) => read(offset, field));
    if (record.some(value => value !== null)) records.push(record);
  }
  return { headers, records };
}

/** @param measure - Aggregate for this card or series. @param records - One category or the full source.
 * @returns Result in raw numeric units. */
function aggregate(measure: WorkbookDashboardMeasure, records: readonly (readonly WorkbookDashboardValue[])[]): number | null {
  if (measure.kind === "records") return records.length;
  const { aggregate, field } = measure;
  if (aggregate === "distinct") return new Set(records.flatMap(record => record[field] == null ? [] : [workbookPivotKey(record[field])])).size;
  const state = createWorkbookPivotStatistic();
  for (const record of records) addWorkbookPivotStatistic(record[field] ?? null, state);
  if ((aggregate === "min" || aggregate === "max") && !state.numbers) return null;
  return summarizeWorkbookPivotStatistic(state, aggregate);
}

/** @param component - The chart card to project. @param headers - Labels from the source.
 * @param records - Published records after visibility filtering. @returns Plot data aligned by category. */
function plot(component: Extract<WorkbookDashboardComponent, { kind: "chart" }>, headers: readonly string[],
  records: readonly WorkbookDashboardValue[][]): WorkbookDashboardContent {
  const { category, measures, sort, subtotal } = component;
  const groups = new Map<string, { label: WorkbookDashboardValue; records: WorkbookDashboardValue[][] }>();
  records.forEach((record, index) => {
    const label = category === null ? index + 1 : record[category] ?? null;
    const key = subtotal ? workbookPivotKey(label) : String(index);
    const group = groups.get(key);
    if (group) group.records.push(record);
    else groups.set(key, { label, records: [record] });
  });
  if (groups.size > maximumWorkbookDashboardPoints) return { kind: "unavailable", reason: "point-limit" };
  const values = [...groups.values()].map(({ label, records }) => ({ label, summaries: measures.map(measure => aggregate(measure, records)) }));
  if (sort) values.sort((a, b) => {
    if (sort.by === "category") return compareWorkbookPivotMembers(a.label, b.label, sort.direction === "desc");
    const left = a.summaries[sort.series ?? 0] ?? null, right = b.summaries[sort.series ?? 0] ?? null;
    if (left === null || right === null) return left === right ? 0 : left === null ? 1 : -1;
    return sort.direction === "desc" ? right - left : left - right;
  });
  return {
    kind: "chart", categories: values.map(({ label }) => label === null ? "(空白)" : String(label)),
    series: measures.map((item, index) => ({
      name: item.kind === "records" ? "记录总数" : headers[item.field]!,
      values: values.map(({ summaries }) => summaries[index]!),
      ...(component.chartType === "combination" && { plot: item.plot ?? (index === measures.length - 1
        ? { type: "line" as const, axis: "secondary" as const } : { type: "column" as const, axis: "primary" as const }) })
    }))
  };
}

/** @param component - Settings for one tile. @param reader - Committed source values. @returns Its display data or a reason. */
export function readWorkbookDashboardComponent(component: WorkbookDashboardComponent, reader: WorkbookDashboardReader): WorkbookDashboardContent {
  if (component.kind === "text") return { kind: "text", text: component.text };
  if (!component.source) return { kind: "unavailable", reason: "missing-source" };
  let data: ReturnType<typeof readWorkbookDashboardRecords>;
  try { data = readWorkbookDashboardRecords(component.source, reader); }
  catch { return { kind: "unavailable", reason: "unreadable" }; }
  try {
    return component.kind === "chart" ? plot(component, data.headers, data.records) : { kind: "metric", value: aggregate(component.measure, data.records) };
  } catch { return { kind: "unavailable", reason: "invalid-result" }; }
}

/** @param board - Authoritative current configuration. @param reader - Published same-revision inputs.
 * @returns Renderable tiles in dashboard order. */
export function readWorkbookDashboard(board: WorkbookDashboard, reader: WorkbookDashboardReader): readonly WorkbookDashboardCard[] {
  return board.components.map(component => ({ component, data: readWorkbookDashboardComponent(component, reader) }));
}
