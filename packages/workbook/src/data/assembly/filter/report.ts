import { WorkbookError } from "../../../model/error";
import { parseWorkbookColumn, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookRange, WorkbookValue } from "../../../model/types";
import { compileWorkbookRowFilter, workbookFilterValue } from "../../filter";
import { createWorkbookTableNames, workbookTableGroupName } from "../names";
import { workbookTableOutput } from "../output";
import { maximumWorkbookTableOutputs } from "../schema";
import type { WorkbookFilterExportOptions, WorkbookTableDatum, WorkbookTableOutput, WorkbookTablePlan, WorkbookTableReader, WorkbookTableValue } from "../types";

/** @param label - Generated spreadsheet scalar. @returns A value cell detached from the source. */
function literal(label: WorkbookValue | null): WorkbookTableDatum { return { value: { status: "value", value: label } }; }

/** @param target - Validated filter rectangle. @param options - Output and active filter column.
 * @param reader - Visibility, values, and formatting from the captured revision. @returns Copy plan for sheets and independent files. */
export function planWorkbookFilterExport(target: WorkbookRange, { column: label, mode, selection }: WorkbookFilterExportOptions,
  reader: WorkbookTableReader): WorkbookTablePlan {
  const { sheetId, startRow, endRow, startColumn, endColumn } = target;
  const column = parseWorkbookColumn(label);
  if (column < startColumn || column > endColumn || reader.columnHidden(sheetId, column)) {
    throw new WorkbookError("invalid-input", "请选择筛选范围中的可见列。");
  }
  if (selection && !selection.blanks && !selection.values.length) {
    throw new WorkbookError("invalid-input", "请至少选择一个要导出的筛选值。");
  }
  const count = mode === "counts" || mode === "chart";
  if (!count && reader.mergedRanges(target).length) {
    throw new WorkbookError("command-unavailable", "请先取消筛选区域中的合并单元格，再导出明细。");
  }
  const columns = count ? [column] : Array.from({ length: endColumn - startColumn + 1 }, (_, index) => startColumn + index)
    .filter(index => !reader.columnHidden(sheetId, index));
  /** @param row - Source row. @param column - Source column. @returns A settled value or formula error. */
  function readValue(row: number, column: number): WorkbookTableValue {
    const value = reader.result({ sheetId, row, column });
    if (value.status !== "value" && value.status !== "error") {
      throw new WorkbookError("calculation-unavailable", "请先完成筛选范围的公式计算，再导出结果。");
    }
    return value;
  }
  /** @param row - Visible source row or the header. @returns Values in exported column order. */
  function readRow(row: number): WorkbookTableDatum[] {
    return columns.map(column => ({ source: { sheetId, row, column }, value: readValue(row, column) }));
  }

  // Intersect the saved criterion with the reviewed visible rows before reading each result record.
  const accepts = selection && compileWorkbookRowFilter([{ column, rule: { kind: "values", ...selection } }], reader.dateSystem);
  const header = readRow(startRow);
  const rows: WorkbookTableDatum[][] = [];
  for (let row = startRow + 1; row <= endRow; row++) {
    if (reader.hidden(sheetId, row) || accepts && !accepts(column => readValue(row, column))) continue;
    rows.push(readRow(row));
  }
  if (!rows.length) throw new WorkbookError("invalid-input", "筛选范围没有可导出的数据行。");
  const name = createWorkbookTableNames(reader.worksheets().map(sheet => sheet.name));
  let outputs: readonly WorkbookTableOutput[];
  if (mode === "rows") {
    outputs = [workbookTableOutput({ name: name("筛选结果") }, [header, ...rows], columns.length, 1)];
  } else {
    const index = columns.indexOf(column);
    const groups = classify(rows, index);
    if (count) {
      if ((groups.length + 1) * 3 > workbookTransactionCellLimit) {
        throw new WorkbookError("resource-limit", "请缩小筛选范围后再统计计数。");
      }
      const title = [literal(workbookFilterValue(header[index]!.value) ?? "值"), literal("计数"), literal("占比")];
      const counts = groups.sort((left, right) => right.rows.length - left.rows.length).map(({ label, rows: group }) =>
        [literal(label), literal(group.length), { ...literal(group.length / rows.length), format: { numberFormat: "0.0%" } }]);
      const output = workbookTableOutput({ name: name("筛选计数") }, [title, ...counts], 3, 1);
      outputs = [{ ...output, ...(mode === "chart" && { frequencyChart: true as const }) }];
    } else {
      if (groups.length > maximumWorkbookTableOutputs || (rows.length + groups.length) * columns.length > workbookTransactionCellLimit) {
        throw new WorkbookError("resource-limit", "请减少筛选范围或分类数量后再导出。");
      }
      outputs = groups.map(({ label, rows: group }) => workbookTableOutput(
        { name: name(workbookTableGroupName(label ?? "空白")), group: literal(label).value }, [header, ...group], columns.length, 1));
    }
  }
  const errorValues = outputs.reduce((total, output) => total + output.rows.reduce((count, row) =>
    count + row.filter(({ value }) => value.status === "error").length, 0), 0);
  const preview = Object.freeze({ kind: "exportFilterResults" as const, sources: Object.freeze([Object.freeze(target)]),
    outputs: Object.freeze(outputs.map(output => output.preview)), dataRows: outputs.reduce((sum, output) => sum + output.preview.rows - 1, 0),
    skippedRows: endRow - startRow - rows.length, collisions: 0, errorValues });
  return { preview, outputs };
}

/** @param rows - Visible data. @param index - Filter column in the compacted output. @returns Groups in source order. */
function classify(rows: readonly WorkbookTableDatum[][], index: number) {
  // Match the same case-insensitive value labels used by the header filter.
  const groups = new Map<string | null, { label: string | null; rows: WorkbookTableDatum[][] }>();
  for (const row of rows) {
    const label = workbookFilterValue(row[index]!.value);
    const key = label?.toUpperCase() ?? null;
    const known = groups.get(key);
    if (known) known.rows.push(row);
    else groups.set(key, { label, rows: [row] });
  }
  return [...groups.values()];
}
