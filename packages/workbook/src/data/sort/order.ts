import { workbookIconKey } from "../icons";
import { WorkbookError } from "../../model/error";
import type { WorkbookCellResult } from "../../model/types";
import type { WorkbookRangeOrder } from "../../structure/types";
import { workbookSortKeyIndex } from "./state";
import type { WorkbookSortReader, WorkbookSortState } from "./types";

/** @param result - Sort key with a known result. @returns Spreadsheet value rank, with blanks last. */
function sortRank(result: WorkbookCellResult): number {
  if (result.status === "error") return 3;
  if (result.status !== "value" || result.value === null || result.value === "") return 4;
  return typeof result.value === "number" ? 0 : typeof result.value === "string" ? 1 : 2;
}

/** @param a - First known key. @param b - Second known key. @param direction - Ascending or descending.
 * @param text - Fixed-locale comparator. @returns Relative order, leaving empty keys last in either direction. */
function compareKeys(a: WorkbookCellResult, b: WorkbookCellResult, direction: "asc" | "desc", text: Intl.Collator): number {
  const left = sortRank(a), right = sortRank(b);
  if (left === 4 || right === 4) return left - right;
  let order = left - right;
  if (order === 0 && a.status === "value" && b.status === "value") {
    if (typeof a.value === "string" && typeof b.value === "string") order = text.compare(a.value, b.value);
    else order = Number(a.value) - Number(b.value);
  }
  return direction === "asc" ? order : -order;
}

/** @param value - Text, number or Boolean to compare with the authored list.
 * @param caseSensitive - Whether text case distinguishes entries. @returns A stable matching token. */
function sortListValue(value: string | number | boolean, caseSensitive: boolean): string {
  const text = (typeof value === "boolean" ? value ? "TRUE" : "FALSE" : String(value)).normalize();
  return caseSensitive ? text : text.toLowerCase();
}

/** @param list - Values in authored priority order. @param descending - Whether to reverse the list.
 * @param caseSensitive - Whether case distinguishes entries. @returns Priorities by normalized value. */
function sortListRanks(list: readonly string[], descending: boolean, caseSensitive: boolean): ReadonlyMap<string, number> {
  const ranks = new Map<string, number>();
  const ordered = descending ? [...list].reverse() : list;
  for (const [rank, value] of ordered.entries()) {
    const token = sortListValue(value, caseSensitive);
    if (!ranks.has(token)) ranks.set(token, rank);
  }
  return ranks;
}

/** @param state - Validated data body and ordered keys.
 * @param read - Revision-specific visibility and comparison values.
 * @returns Exact source-to-destination permutation, or undefined when already in order. */
export function planWorkbookRangeOrder(state: WorkbookSortState, { visible, result: readValue, paint, icon: readIcon }: WorkbookSortReader):
  WorkbookRangeOrder | undefined {
  const { range: body, axis, caseSensitive = false, sortMethod } = state;
  const { sheetId, startColumn, endColumn, startRow, endRow } = body;
  const across = axis === "column";
  const first = across ? startColumn : startRow, last = across ? endColumn : endRow;
  const keys = state.keys.map(key => ({
    at: workbookSortKeyIndex(key), key,
    direction: "direction" in key ? key.direction : key.position === "first" ? "asc" as const : "desc" as const,
    list: "direction" in key && key.customList ? sortListRanks(key.customList, key.direction === "desc", caseSensitive) : undefined,
    icon: "icon" in key ? workbookIconKey(key.icon) : undefined
  }));
  const stroke = sortMethod === "stroke";
  const compare = new Intl.Collator(stroke ? "zh-CN-u-co-stroke" : "zh-CN-u-co-pinyin", { sensitivity: caseSensitive ? "variant" : "accent" });
  if (stroke && compare.resolvedOptions().collation !== "stroke") {
    throw new WorkbookError("command-unavailable", "当前运行环境无法按中文笔画排序。");
  }
  const custom = keys.some(key => key.list);
  const records: Array<{ index: number; values: WorkbookCellResult[]; ranks?: number[] }> = [];
  const destinations = Array.from({ length: last - first + 1 }, (_, index) => first + index);
  for (const index of destinations) {
    if (!visible(index)) continue;
    // Resolve each comparison key once in source order, before any record moves.
    const values = keys.map(({ at, key, icon }): WorkbookCellResult => {
      const address = { sheetId, row: across ? at : index, column: across ? index : at };
      if ("direction" in key) return readValue(address);
      const matches = "icon" in key ? workbookIconKey(readIcon(address) ?? null) === icon
        : paint(address, key.source) === key.color;
      return { status: "value", value: Number(!matches) };
    });
    // Resolve list priorities once per value as well. All unmatched values use the ordinary comparison.
    const ranks = custom ? keys.map(({ list }, position) => {
      const result = values[position]!;
      return (list && result.status === "value" && result.value !== null
        ? list.get(sortListValue(result.value, caseSensitive)) : undefined) ?? Infinity;
    }) : undefined;
    records.push({ index, values, ...(ranks && { ranks }) });
  }
  const slots = records.map(record => record.index);
  records.sort((a, b) => {
    for (const [index, key] of keys.entries()) {
      const left = a.ranks?.[index] ?? Infinity, right = b.ranks?.[index] ?? Infinity;
      if (left !== right) return left - right;
      if (left !== Infinity) continue;
      const result = compareKeys(a.values[index]!, b.values[index]!, key.direction, compare);
      if (result !== 0) return result;
    }
    return a.index - b.index;
  });
  for (const [index, record] of records.entries()) destinations[record.index - first] = slots[index]!;
  if (destinations.every((destination, index) => destination === first + index)) return;
  const placement = { ...body, destinations: Object.freeze(destinations) };
  return across ? Object.freeze({ ...placement, axis: "column" }) : Object.freeze(placement);
}
