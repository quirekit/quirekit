import { copyWorkbookCell } from "../../model/cell";
import { workbookDateSerial } from "../../model/date";
import { WorkbookError } from "../../model/error";
import { validateWorkbookRange, workbookRangeSize } from "../../model/range";
import type { WorkbookAddress, WorkbookCellResult, WorkbookRange } from "../../model/types";
import { workbookFilterDateSerial } from "../filter/dates";
import { isWorkbookClockFormat, isWorkbookClockSerial } from "./calendar/time";
import type { WorkbookPivotDateReader } from "./calendar/types";
import type { WorkbookPivotCache, WorkbookPivotValue } from "./types";

/** Bound on source and output values in a single pivot calculation. */
export const maximumWorkbookPivotCells = 100_000;
/** Maximum number of source columns supported by one editable pivot cache. */
export const maximumWorkbookPivotFields = 128;

const lastDate = { "1900": workbookDateSerial(9999, 12, 31, "1900"), "1904": workbookDateSerial(9999, 12, 31, "1904") };
const canonicalCaches = new WeakSet<WorkbookPivotCache>();

/** @param value - Native source scalar. @returns Collation key that preserves cell types. */
export function workbookPivotKey(value: WorkbookPivotValue): string {
  return JSON.stringify(typeof value === "string" ? value.toUpperCase() : value);
}

/** @param fields - Untrusted header captions. @returns Unique, trimmed field captions. */
function canonicalFields(fields: readonly WorkbookPivotValue[]): readonly string[] {
  const names = new Set<string>();
  return Object.freeze(fields.map(value => {
    const name = typeof value === "string" ? value.trim() : "";
    const folded = name.toUpperCase();
    if (!name || name.length > 255 || names.has(folded) || /[\u0000-\u001f]/u.test(name)) {
      throw new WorkbookError("invalid-input", "数据透视表需要一行非空且不重复的文本表头。");
    }
    names.add(folded);
    return name;
  }));
}

/** @param range - Proposed worksheet source. @returns Its bounded field count. */
export function checkWorkbookPivotSource(range: WorkbookRange): number {
  validateWorkbookRange(range);
  const columns = range.endColumn - range.startColumn + 1;
  if (range.startRow === range.endRow) {
    throw new WorkbookError("invalid-input", "请选择包含表头和数据的区域。");
  }
  if (columns > maximumWorkbookPivotFields || workbookRangeSize(range) > maximumWorkbookPivotCells) {
    throw new WorkbookError("resource-limit", "所选数据源超出数据透视表的可计算范围。");
  }
  return columns;
}

/** @param value - Scalar from a persisted cache or authored filter. @returns Checked workbook value. */
export function copyWorkbookPivotValue(value: WorkbookPivotValue): WorkbookPivotValue {
  if (value === null) return null;
  const cell = copyWorkbookCell({ kind: "value", value });
  if (cell.kind !== "value") throw new WorkbookError("invalid-input", "无效的透视表缓存值。");
  return cell.value;
}

/** @param cache - Detached source data from a checkpoint. @param width - Source count at the current position.
 * @returns Immutable typed cache. A prior refresh can have a different row count after source insertion. */
export function copyWorkbookPivotCache(cache: WorkbookPivotCache, width: number): WorkbookPivotCache {
  if (cache.fields.length !== width || cache.records.length * width > maximumWorkbookPivotCells) {
    throw new WorkbookError("invalid-input", "数据透视表的缓存与源字段不匹配。");
  }
  if (canonicalCaches.has(cache)) return cache;
  const fields = canonicalFields(cache.fields);
  const records = Object.freeze(cache.records.map(record => {
    if (record.length !== width) throw new WorkbookError("invalid-input", "数据透视表的源记录字段数不一致。");
    return Object.freeze(record.map(copyWorkbookPivotValue));
  }));
  const dateFields = [...(cache.dateFields ?? [])].sort((left, right) => left - right);
  const dateSystem = cache.dateSystem;
  const timeFields = [...(cache.timeFields ?? [])].sort((left, right) => left - right);
  if (dateFields.length && ((dateSystem !== "1900" && dateSystem !== "1904") || !records.length
    || new Set(dateFields).size !== dateFields.length || dateFields.some(field =>
      !Number.isInteger(field) || field < 0 || field >= width || records.some(record => {
        const value = record[field];
        return typeof value !== "number" || value < (dateSystem === "1900" ? 1 : 0) || value >= lastDate[dateSystem] + 1;
      })))) {
    throw new WorkbookError("invalid-input", "数据透视表的日期缓存与源记录不一致。");
  }
  if (timeFields.length && (!records.length || new Set(timeFields).size !== timeFields.length || timeFields.some(field =>
    !Number.isInteger(field) || field < 0 || field >= width || dateFields.includes(field)
    || records.some(record => !isWorkbookClockSerial(record[field]))))) {
    throw new WorkbookError("invalid-input", "数据透视表的时间缓存与源记录不一致。");
  }
  const canonical = Object.freeze({ fields, records,
    ...(dateFields.length && { dateFields: Object.freeze(dateFields), dateSystem }),
    ...(timeFields.length && { timeFields: Object.freeze(timeFields) }) });
  canonicalCaches.add(canonical);
  return canonical;
}

/** @param range - Region including a single header row. @param read - Same-revision input and formula result reader.
 * @param dates - Effective date system and number formats, when known.
 * @returns Typed data ready for use by multiple field layouts. */
export function readWorkbookPivotCache(range: WorkbookRange, read: (address: WorkbookAddress) => WorkbookCellResult,
  dates?: WorkbookPivotDateReader): WorkbookPivotCache {
  const width = checkWorkbookPivotSource(range);
  const candidates = dates ? Array.from({ length: width }, (_, field) => field) : [];
  const dateFields = new Set(candidates), timeFields = new Set(candidates);

  /** @param row - Source row. @returns Cells in source field order. */
  function record(row: number): readonly WorkbookPivotValue[] {
    return Object.freeze(Array.from({ length: width }, (_, offset) => {
      const address = { sheetId: range.sheetId, row, column: range.startColumn + offset };
      const result = read(address);
      if (result.status !== "value") {
        throw new WorkbookError("calculation-unavailable", "数据源中存在错误或尚未计算的公式，请先修正源数据。");
      }
      // The same saved format determines eligibility for each otherwise numeric column.
      if (row !== range.startRow && dates && (dateFields.has(offset) || timeFields.has(offset))) {
        const format = dates.numberFormat(address);
        if (dateFields.has(offset) && workbookFilterDateSerial(result, format, dates.dateSystem) === null) dateFields.delete(offset);
        if (timeFields.has(offset) && (!isWorkbookClockSerial(result.value) || !isWorkbookClockFormat(format, result.value))) timeFields.delete(offset);
      }
      return copyWorkbookPivotValue(result.value);
    }));
  }
  const fields = canonicalFields(record(range.startRow));
  const records = Object.freeze(Array.from({ length: range.endRow - range.startRow }, (_, index) => record(range.startRow + index + 1)));
  return Object.freeze({ fields, records,
    ...(dates && dateFields.size && { dateFields: Object.freeze([...dateFields]), dateSystem: dates.dateSystem }),
    ...(timeFields.size && { timeFields: Object.freeze([...timeFields]) }) });
}
