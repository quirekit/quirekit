import { WorkbookError } from "../../model/error";
import { validateWorkbookRange, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { readWorkbookPivotDetails } from "../pivot/details";
import { createWorkbookTableNames } from "./names";
import { workbookTableOutput } from "./output";
import type { WorkbookPivotDetailOptions, WorkbookTableDatum, WorkbookTablePlan, WorkbookTableReader } from "./types";

/** @param target - A single PivotTable value cell. @param options - Chosen table and result name.
 * @param reader - Workbook directory and caches at this revision. @returns An independent sheet of typed cached values. */
export function planWorkbookPivotDetails(target: WorkbookRange, options: WorkbookPivotDetailOptions, reader: WorkbookTableReader): WorkbookTablePlan {
  validateWorkbookRange(target);
  const table = reader.pivotTable(options.id);
  if (!table) throw new WorkbookError("invalid-input", "找不到此数据透视表。");
  const records = readWorkbookPivotDetails(table, target);
  const { fields, dateFields, timeFields } = table.cache;
  if ((records.length + 1) * fields.length > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "明细记录超出单次输出上限，请选择更细的分组。");
  }
  const allocate = createWorkbookTableNames(reader.worksheets().map(sheet => sheet.name));
  const dateFormats = new Map((dateFields ?? []).map(field => [field, {
    numberFormat: records.some(record => !Number.isInteger(record[field])) ? "yyyy-mm-dd hh:mm:ss" : "yyyy-mm-dd"
  }]));
  for (const field of timeFields ?? []) dateFormats.set(field, { numberFormat: "hh:mm:ss" });
  const rows: WorkbookTableDatum[][] = [fields.map(value => ({ value: { status: "value", value } })),
    ...records.map(record => record.map((value, field) => ({ value: { status: "value" as const, value }, format: dateFormats.get(field) })))];
  const output = workbookTableOutput({ name: allocate(options.name ?? "透视明细") }, rows, fields.length, 1);
  return { outputs: [output], preview: { kind: "showPivotDetails", sources: [target, table.source], outputs: [output.preview],
    dataRows: records.length, skippedRows: table.cache.records.length - records.length, collisions: 0, errorValues: 0 } };
}
