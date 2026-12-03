import { matchingWorkbookValidationRules } from "../../data/validation/lookup";
import { WorkbookError } from "../../model/error";
import { indexWorkbookRanges } from "../../model/range-index";
import { validateWorkbookAddress, validateWorkbookRange, workbookColumns, workbookRangeContains, workbookRangeSize,
  workbookRows, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookAddress, WorkbookCellRead, WorkbookCellResult, WorkbookRange } from "../../model/types";
import { orderedWorkbookLocations, packWorkbookLocationCells, visibleWorkbookLocations } from "./areas";
import type { WorkbookLocationDataType, WorkbookLocationQuery, WorkbookLocationReader } from "./types";

const dataTypes: readonly WorkbookLocationDataType[] = ["number", "text", "logical", "error"];

/** @param address - Logical cell. @returns Its one-cell rectangle. */
function point({ sheetId, row, column }: WorkbookAddress): WorkbookRange {
  return { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
}

/** @param result - Value from the workbook calculator. @returns Locatable result type when calculated and nonempty. */
function dataType(result: WorkbookCellResult): WorkbookLocationDataType | undefined {
  if (result.status === "error") return "error";
  if (result.status !== "value" || result.value === null) return;
  return typeof result.value === "boolean" ? "logical" : typeof result.value === "string" ? "text" : "number";
}

/** @param cell - Source cell. @returns A typed comparison key, keeping blank, text, errors and unavailable results distinct. */
function valueKey({ input, result }: WorkbookCellRead): string | number | boolean | null {
  if (input?.kind === "image") return "image:" + input.assetId;
  if (result.status === "error") return "error:" + result.code;
  if (result.status !== "value") throw new WorkbookError("calculation-unavailable", "请等待公式计算后再比较单元格。");
  return typeof result.value === "string" ? "text:" + result.value : result.value;
}

/** @param anchor - Active workbook cell. @param query - Requested condition and optional captured rectangle.
 * @param reader - Published read authority. @returns The exact worksheet areas to select. */
export function locateWorkbookCells(anchor: WorkbookAddress, query: WorkbookLocationQuery, reader: WorkbookLocationReader): WorkbookRange[] {
  validateWorkbookAddress(anchor);
  const { sheetId } = anchor;
  const whole = { sheetId, startRow: 0, startColumn: 0, endRow: workbookRows - 1, endColumn: workbookColumns - 1 };
  const selected = query.scope;
  if (selected) {
    validateWorkbookRange(selected);
    if (selected.sheetId !== sheetId) throw new WorkbookError("invalid-input", "定位范围必须在当前工作表内。");
  }
  if (query.kind === "region") return [reader.region(anchor)];
  if (query.kind === "last") {
    const used = reader.used();
    return used ? [point({ sheetId, row: used.endRow, column: used.endColumn })] : [];
  }
  const scope = selected ?? (query.kind === "blank" || query.kind === "visible" || query.kind.endsWith("-differences")
    ? reader.used() ?? point(anchor) : whole);
  if (query.kind === "merged") return orderedWorkbookLocations(reader.merges(scope));
  if (query.kind === "validation") return validationLocations(anchor, scope, query.validation === "same", reader);
  if (query.kind === "visible") {
    if (scope.endRow - scope.startRow + scope.endColumn - scope.startColumn + 2 > workbookTransactionCellLimit) {
      throw new WorkbookError("resource-limit", "可见范围过大，请缩小定位范围。");
    }
    return visibleWorkbookLocations(scope, reader.rowHidden, reader.columnHidden);
  }

  // Classify stored inputs sparsely. Only conditions that compare empty positions need a dense walk.
  const locateMerge = indexWorkbookRanges(reader.merges(scope), range => range);
  const points: number[] = [];
  const merges = new Set<WorkbookRange>();
  /** @param row - Matched row. @param column - Matched column. */
  function match(row: number, column: number): void {
    const merged = locateMerge(point({ sheetId, row, column }), range => {
      if (row === range.startRow && column === range.startColumn) merges.add(range);
      return true;
    });
    if (!merged) points.push(row * workbookColumns + column);
  }
  if (query.kind === "data") {
    const types = new Set(query.types ?? dataTypes);
    const allTypes = dataTypes.every(type => types.has(type));
    const allInputs = query.formulas === undefined && query.constants === undefined;
    const formulas = query.formulas ?? allInputs;
    const constants = query.constants ?? allInputs;
    let seen = 0;
    for (const { row, column, input, result } of reader.inputs(scope)) {
      if (++seen > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "数据范围过大，请缩小定位范围。");
      if (input?.kind === "formula") {
        if (!formulas) continue;
        if (allTypes) { match(row, column); continue; }
        if (types.size && (result.status === "pending" || result.status === "unavailable")) {
          throw new WorkbookError("calculation-unavailable", "部分公式结果尚不可用。可勾选所有数据类型后定位公式。");
        }
      } else if (!constants) continue;
      const type = dataType(result);
      if (type && types.has(type)) match(row, column);
    }
  } else if (query.kind === "comments") {
    for (const address of reader.comments(scope)) if (workbookRangeContains(scope, point(address))) match(address.row, address.column);
  } else {
    collectComparedCells(anchor, query, scope, reader, match);
  }
  return orderedWorkbookLocations([...packWorkbookLocationCells(sheetId, points), ...merges]);
}

/** @param anchor - Active cell whose rule supplies matching settings. @param scope - Search rectangle.
 * @param same - Whether to require equivalent settings. @param reader - Published worksheet rules.
 * @returns Exact rule coverage within the search rectangle. */
function validationLocations(anchor: WorkbookAddress, scope: WorkbookRange, same: boolean, reader: WorkbookLocationReader): WorkbookRange[] {
  const reference = same ? reader.validations(point(anchor))[0] : undefined;
  if (same && !reference) return [];
  const candidates = reader.validations(scope);
  const matches = reference ? matchingWorkbookValidationRules(reference, candidates) : candidates;
  return orderedWorkbookLocations(matches.map(({ range }) => ({
    sheetId: scope.sheetId, startRow: Math.max(range.startRow, scope.startRow), endRow: Math.min(range.endRow, scope.endRow),
    startColumn: Math.max(range.startColumn, scope.startColumn), endColumn: Math.min(range.endColumn, scope.endColumn)
  })));
}

/** @param anchor - Active cell setting the comparison row or column. @param query - Dense location condition.
 * @param scope - Worksheet rectangle. @param reader - Current revision. @param match - Record a qualifying position. */
function collectComparedCells(anchor: WorkbookAddress, query: WorkbookLocationQuery, scope: WorkbookRange,
  reader: WorkbookLocationReader, match: (row: number, column: number) => void): void {
  if (workbookRangeSize(scope) > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "搜索范围超过 10 万格，请缩小定位范围。");
  const { sheetId, startRow, endRow, startColumn, endColumn } = scope;
  const byRow = query.kind === "row-differences";
  const blank = query.kind === "blank";
  const comparison = new Map<number, ReturnType<typeof valueKey>>();
  const baseRow = Math.max(startRow, Math.min(endRow, anchor.row));
  const baseColumn = Math.max(startColumn, Math.min(endColumn, anchor.column));
  for (let row = startRow; row <= endRow; row++) for (let column = startColumn; column <= endColumn; column++) {
    const current = reader.cell({ sheetId, row, column });
    if (blank) {
      if (current.input === null && !current.spill && !current.hyperlink) match(row, column);
      continue;
    }
    const key = byRow ? row : column;
    if (!comparison.has(key)) comparison.set(key, valueKey(reader.cell({ sheetId,
      row: byRow ? row : baseRow, column: byRow ? baseColumn : column })));
    if (valueKey(current) !== comparison.get(key)) match(row, column);
  }
}
