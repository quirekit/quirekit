import { Check } from "typebox/value";
import { v4 as uuidv4 } from "uuid";
import { WorkbookError } from "../../model/error";
import { formatWorkbookRange, parseWorkbookRange, workbookRangeSize } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookWorksheetIdentity } from "../../structure/types";
import { copyCombinationValueAxes, workbookCombinationPlotGroups } from "../chart/combination";
import { maximumWorkbookDashboardCells, workbookDashboardSchema } from "./schema";
import type { WorkbookDashboard, WorkbookDashboardComponent, WorkbookDashboardEdit, WorkbookDashboardMeasure, WorkbookDashboardSource } from "./types";

/** @param source - The component's binding. @returns Its physical worksheet area. */
export function workbookDashboardRange(source: WorkbookDashboardSource): WorkbookRange {
  return parseWorkbookRange(source.sheetId, source.range);
}

/** @param board - The dashboard configuration. @returns The cell ranges from which it reads. */
export function workbookDashboardRanges(board: WorkbookDashboard | undefined): readonly WorkbookRange[] {
  return board?.components.flatMap(component =>
    component.kind === "text" || component.source === null ? [] : [workbookDashboardRange(component.source)]) ?? [];
}

/** @param source - A validated rectangle. @param rows - Whether fields run by row.
 * @returns Number of available data fields. */
export function workbookDashboardFieldCount(source: WorkbookRange, rows: boolean): number {
  return rows ? source.endRow - source.startRow + 1 : source.endColumn - source.startColumn + 1;
}

/** @param measure - Checked aggregation recipe. @returns An immutable aggregation recipe. */
function copyMeasure(measure: WorkbookDashboardMeasure): WorkbookDashboardMeasure {
  return Object.freeze({ ...measure, ...(measure.plot && { plot: Object.freeze({ ...measure.plot }) }) });
}

/** @param entry - A proposed component. @param sheets - Available ordinary sheets. @param owner - Owning dashboard.
 * @returns A detached component with a canonical range and validated axes. */
function copyComponent(entry: WorkbookDashboardComponent, sheets: readonly WorkbookWorksheetIdentity[], owner: string): WorkbookDashboardComponent {
  const id = entry.id.toLowerCase();
  if (entry.kind === "text") return Object.freeze({ ...entry, id });
  const binding = entry.source;
  const range = binding && workbookDashboardRange(binding);
  if (binding && (!range || !sheets.some(sheet => sheet.id === binding.sheetId && !sheet.dashboard)
    || binding.sheetId === owner || (binding.fieldsBy === "rows" ? range.endColumn === range.startColumn : range.endRow === range.startRow))) {
    throw new WorkbookError("invalid-input", "仪表盘数据源须为普通工作表中包含表头和记录的区域。");
  }
  const source = range && Object.freeze({ ...binding!, range: formatWorkbookRange(range) });
  const measures = entry.kind === "metric" ? [entry.measure] : entry.measures;
  const fields = range ? workbookDashboardFieldCount(range, binding!.fieldsBy === "rows") : Infinity;
  if (measures.some(measure => measure.kind === "field" && measure.field >= fields)
    || entry.kind === "chart" && entry.category !== null && entry.category >= fields) {
    throw new WorkbookError("invalid-input", "仪表盘的分类或统计字段超出来源范围。");
  }
  if (entry.kind === "metric") {
    if (entry.measure.plot) throw new WorkbookError("invalid-input", "统计卡无需图表系列设置。");
    return Object.freeze({ ...entry, id, source, measure: copyMeasure(entry.measure),
      ...(entry.format && { format: Object.freeze({ ...entry.format }) }) });
  }
  const combination = entry.chartType === "combination";
  if (combination) copyCombinationValueAxes(undefined, workbookCombinationPlotGroups(measures));
  if (!combination && measures.some(item => item.plot && (item.plot.type !== entry.chartType || item.plot.axis !== "primary"))) {
    throw new WorkbookError("invalid-input", "Only combination charts can assign series to a different plot or axis. Omit measures[].plot for this chart.");
  }
  if (entry.chartType === "pie" && measures.length !== 1
    || entry.sort?.by === "value" && (entry.sort.series ?? 0) >= measures.length
    || entry.subtotal && entry.category === null) {
    throw new WorkbookError("invalid-input", "图表类型、分类、系列或排序依据不匹配。");
  }
  // Ordinary charts already choose their shape and use one value axis.
  // Canonicalize redundant identical assignments before publishing or saving.
  const series = measures.map(({ plot, ...measure }) => copyMeasure(combination && plot ? { ...measure, plot } : measure));
  return Object.freeze({ ...entry, id, source, measures: Object.freeze(series) as unknown as typeof entry.measures,
    ...(entry.sort && { sort: Object.freeze({ ...entry.sort }) }) });
}

/** @param value - Untrusted board settings. @param sheets - Workbook directory. @param owner - Dashboard worksheet ID.
 * @returns Validated and detached dashboard definition. */
export function copyWorkbookDashboard(value: WorkbookDashboard, sheets: readonly WorkbookWorksheetIdentity[], owner: string): WorkbookDashboard {
  if (!Check(workbookDashboardSchema, value)) throw new WorkbookError("invalid-input", "仪表盘的设置或组件无效。");
  const components = value.components.map(entry => copyComponent(entry, sheets, owner));
  if (new Set(components.map(entry => entry.id)).size !== components.length) {
    throw new WorkbookError("invalid-input", "仪表盘组件标识须唯一。");
  }
  const ranges = workbookDashboardRanges({ components });
  if (ranges.reduce((cells, range) => cells + workbookRangeSize(range), 0) > maximumWorkbookDashboardCells) {
    throw new WorkbookError("resource-limit", "仪表盘的数据源超出读取上限，请缩小范围。");
  }
  return Object.freeze({ ...value, components: Object.freeze(components) });
}

/** @param left - Earlier board. @param right - Proposed board. @returns Whether nothing changes. */
export function sameWorkbookDashboard(left: WorkbookDashboard | undefined, right: WorkbookDashboard | undefined): boolean {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}

/** @param board - Current dashboard. @param edit - One requested change. @returns A prospective board for validation. */
export function editWorkbookDashboard(board: WorkbookDashboard, edit: WorkbookDashboardEdit): WorkbookDashboard {
  if (edit.kind === "settings") return { ...board, ...edit.value };
  const components = [...board.components];
  const index = components.findIndex(component => component.id === edit.id?.toLowerCase());
  if (edit.id && index < 0) throw new WorkbookError("invalid-input", "该仪表盘组件已不存在。");
  if (edit.kind === "put") {
    const component = { ...edit.value, id: edit.id ?? uuidv4() };
    if (index < 0) components.push(component);
    else components[index] = component;
  } else {
    const [component] = components.splice(index, 1);
    if (edit.kind === "move") {
      if (!Number.isInteger(edit.position) || edit.position < 1 || edit.position > board.components.length) {
        throw new WorkbookError("invalid-input", "请输入有效的组件位置。");
      }
      components.splice(edit.position - 1, 0, component!);
    }
  }
  return { ...board, components };
}
