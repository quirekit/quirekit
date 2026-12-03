import { workbookCellTextLimit } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { formatWorkbookColumn, parseWorkbookColumn, validateWorkbookRange, workbookRangeContains } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { isWorkbookFilterColor } from "../colors";
import { copyWorkbookIcon, isWorkbookIconIdentity, workbookIconKey } from "../icons";
import type { WorkbookColumnSortKey, WorkbookSortKey } from "../types";
import type { WorkbookSortState, WorkbookWorksheetSorts } from "./types";

/** Ordered sort priorities supported by the workbook commands. */
export const maximumWorkbookSortKeys = 64;

/** Maximum number of editable items in one native custom sort list. */
export const maximumWorkbookCustomSortItems = 255;

/** @param values - Sort sequence supplied by a command, the UI or an XLSX file.
 * @returns Whether the sequence fits one native comma-delimited attribute. */
export function isWorkbookCustomSortList(values: unknown): values is readonly string[] {
  if (!Array.isArray(values) || !values.length || values.length > maximumWorkbookCustomSortItems) return false;
  let length = values.length - 1;
  for (const value of values) {
    if (typeof value !== "string" || !value.trim() || /[,\r\n]/u.test(value)) return false;
    length += value.length;
    if (length > workbookCellTextLimit) return false;
  }
  return true;
}

/** @param filter - Ordinary filter including its header. @returns Its sortable rows when present. */
export function workbookFilterSortBody(filter: WorkbookRange | undefined): WorkbookRange | undefined {
  if (filter && filter.startRow < filter.endRow) return { ...filter, startRow: filter.startRow + 1 };
}

/** @param left - First rectangle. @param right - Second rectangle. @returns Whether both describe the same cells. */
export function sameWorkbookSortRange(left: WorkbookRange, right: WorkbookRange): boolean {
  return left.sheetId === right.sheetId && left.startRow === right.startRow && left.endRow === right.endRow
    && left.startColumn === right.startColumn && left.endColumn === right.endColumn;
}

/** @param key - Key within its perpendicular axis. @returns Its zero-based coordinate. */
export function workbookSortKeyIndex(key: WorkbookSortKey | WorkbookColumnSortKey): number {
  return "row" in key ? key.row - 1 : parseWorkbookColumn(key.column);
}

/** @param range - Exact data rectangle. @param key - Key along one of its perpendicular lanes.
 * @returns The native reference for the entire comparison lane. */
export function workbookSortKeyRange(range: WorkbookRange, key: WorkbookSortKey | WorkbookColumnSortKey): WorkbookRange {
  const index = workbookSortKeyIndex(key);
  return "row" in key ? { ...range, startRow: index, endRow: index } : { ...range, startColumn: index, endColumn: index };
}

/** @param input - Sort state from a command or a checkpoint. @param sheetId - Worksheet owning the criteria.
 * @returns Canonical state with bounded, ordered keys and immutable coordinates. */
export function copyWorkbookSortState(input: WorkbookSortState, sheetId = input.range.sheetId): WorkbookSortState {
  const { range, axis, keys, caseSensitive, sortMethod } = input;
  validateWorkbookRange(range);
  if (range.sheetId !== sheetId || (axis !== undefined && axis !== "column")
    || (caseSensitive !== undefined && typeof caseSensitive !== "boolean")
    || (sortMethod !== undefined && sortMethod !== "pinYin" && sortMethod !== "stroke")
    || !Array.isArray(keys) || !keys.length || keys.length > maximumWorkbookSortKeys) {
    throw new WorkbookError("invalid-input", "Provide an ordered sort with valid worksheet keys.");
  }
  const copied = { range: Object.freeze({ ...range }), ...(caseSensitive && { caseSensitive }), ...(sortMethod && { sortMethod }) };
  return Object.freeze(axis === "column"
    ? { ...copied, axis, keys: copyKeys(input.keys, range, true) }
    : { ...copied, keys: copyKeys(input.keys, range, false) });
}

/** @param keys - Declared criteria. @param range - Sortable records. @param across - Whether keys use row numbers.
 * @returns A copy with only canonical fields and unique key identities. */
function copyKeys<Key extends WorkbookSortKey | WorkbookColumnSortKey>(keys: readonly Key[], range: WorkbookRange, across: boolean): readonly Key[] {
  const used = new Set<string>();
  return Object.freeze(keys.map(key => {
    if (!key || typeof key !== "object" || ("row" in key && typeof key.row !== "number")) throw invalidKey(across);
    const at = workbookSortKeyIndex(key);
    if (("row" in key) !== across || !Number.isSafeInteger(at)
      || !workbookRangeContains(range, workbookSortKeyRange(range, key))) throw invalidKey(across);
    const coordinate = across ? { row: at + 1 } : { column: formatWorkbookColumn(at) };
    if ("direction" in key && (key.direction === "asc" || key.direction === "desc")) {
      if (used.has(String(at))) throw invalidKey(across);
      used.add(String(at));
      const { direction, customList } = key;
      if (customList !== undefined && !isWorkbookCustomSortList(customList)) {
        throw new WorkbookError("invalid-input", "自定义序列需要非空的单行项目，每项不能包含英文逗号。");
      }
      return Object.freeze({ ...coordinate, direction, ...(customList && { customList: Object.freeze([...customList]) }) }) as Key;
    }
    if ("icon" in key && (key.position === "first" || key.position === "last")
      && (key.icon === null || isWorkbookIconIdentity(key.icon))) {
      const id = `${at}:icon:${workbookIconKey(key.icon)}`;
      if (used.has(id)) throw invalidKey(across);
      used.add(id);
      return Object.freeze({ ...coordinate, icon: copyWorkbookIcon(key.icon), position: key.position }) as Key;
    }
    if ("source" in key && (key.position === "first" || key.position === "last") && (key.source === "fill" || key.source === "font")
      && (key.source === "fill" && key.color === null || isWorkbookFilterColor(key.color))) {
      const color = key.color?.toUpperCase() ?? null;
      const id = `${at}:${key.source}:${color}`;
      if (used.has(id)) throw invalidKey(across);
      used.add(id);
      return Object.freeze({ ...coordinate, source: key.source, color, position: key.position }) as Key;
    }
    throw invalidKey(across);
  }));
}

/** @param across - Whether the priority identifies a row. @returns An invalid sort key error. */
function invalidKey(across: boolean): WorkbookError {
  return new WorkbookError("invalid-input", across ? "请选择范围内的排序行，每个值、颜色或图标条件只添加一次。"
    : "请选择范围内的排序列，每个值、颜色或图标条件只添加一次。");
}

/** @param input - Worksheet criteria, if any. @param sheetId - Owning worksheet. @param filter - Its ordinary filter's range.
 * @returns Validated sort states with independent native owners. */
export function copyWorkbookWorksheetSorts(input: WorkbookWorksheetSorts | null | undefined, sheetId: string,
  filter: WorkbookRange | undefined): WorkbookWorksheetSorts | null {
  const worksheet = input?.worksheet && copyWorkbookSortState(input.worksheet, sheetId);
  const filtered = input?.filter && copyWorkbookSortState(input.filter, sheetId);
  const body = filtered && workbookFilterSortBody(filter);
  if (filtered && (filtered.axis === "column" || !body || !sameWorkbookSortRange(filtered.range, body))) {
    throw new WorkbookError("invalid-input", "A filter sort must apply to the complete data area of its worksheet filter.");
  }
  return worksheet || filtered ? Object.freeze({ ...(worksheet && { worksheet }), ...(filtered && { filter: filtered }) }) : null;
}

/** @param left - First saved condition. @param right - Second condition. @returns Whether both describe the same sort. */
export function sameWorkbookSortState(left?: WorkbookSortState, right?: WorkbookSortState): boolean {
  return left === right || Boolean(left && right && sameWorkbookSortRange(left.range, right.range)
    && left.axis === right.axis && Boolean(left.caseSensitive) === Boolean(right.caseSensitive) && left.sortMethod === right.sortMethod
    && left.keys.length === right.keys.length && left.keys.every((key, index) => {
      const other = right.keys[index]!;
      if (workbookSortKeyIndex(key) !== workbookSortKeyIndex(other)) return false;
      if ("direction" in key) return "direction" in other && key.direction === other.direction
        && key.customList?.length === other.customList?.length && (!key.customList || key.customList.every((item, index) => item === other.customList?.[index]));
      if ("icon" in key) return "icon" in other && workbookIconKey(key.icon) === workbookIconKey(other.icon) && key.position === other.position;
      return "source" in other && key.source === other.source && key.color === other.color && key.position === other.position;
    }));
}

/** @param left - First worksheet sort collection. @param right - Second collection. @returns Semantic equality. */
export function sameWorkbookWorksheetSorts(left?: WorkbookWorksheetSorts | null, right?: WorkbookWorksheetSorts | null): boolean {
  return sameWorkbookSortState(left?.worksheet, right?.worksheet) && sameWorkbookSortState(left?.filter, right?.filter);
}
