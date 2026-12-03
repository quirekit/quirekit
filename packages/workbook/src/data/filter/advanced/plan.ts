import { copyWorkbookLocalPredicate, rebaseWorkbookFormula } from "../../../formula/predicate";
import type { WorkbookFormulaPlan, WorkbookFormulaProbe } from "../../../formula/types";
import { WorkbookError } from "../../../model/error";
import { formatWorkbookRange, validateWorkbookRange, workbookRangeSize,
  workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookCellResult, WorkbookRange } from "../../../model/types";
import { compileWorkbookAdvancedCondition } from "./conditions";
import { copyWorkbookAdvancedFilter } from "./settings";
import type { WorkbookAdvancedFilter, WorkbookAdvancedFilterReader, WorkbookAdvancedFilterSelection } from "./types";

const maximumPredicateCharacters = 2_000_000;

/** @param value - Result at the top of a list or criteria column. @returns Case-independent textual field identity. */
export function workbookAdvancedHeading(value: WorkbookCellResult): string | undefined {
  return value.status === "value" && typeof value.value === "string" ? value.value.trim().normalize().toUpperCase() || undefined : undefined;
}

/** @param range - List with one header row. @param settings - Conditions and duplicate handling.
 * @param reader - Calculated values and merge geometry at a single revision.
 * @returns A single formula batch and a selector for its results at the same checkpoint. */
export function planWorkbookAdvancedFilter(range: WorkbookRange, settings: WorkbookAdvancedFilter,
  reader: WorkbookAdvancedFilterReader): WorkbookFormulaPlan<WorkbookAdvancedFilterSelection> {
  validateWorkbookRange(range);
  const { criteria, uniqueOnly } = copyWorkbookAdvancedFilter(range, settings);
  if (workbookRangeSize(range) + (criteria ? workbookRangeSize(criteria) : 0) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "请缩小列表或条件区域后再高级筛选。");
  }
  if (reader.intersectsMerge(range) || criteria && reader.intersectsMerge(criteria)) {
    throw new WorkbookError("command-unavailable", "请从没有合并单元格的区域筛选记录。");
  }
  const { sheetId, startRow, endRow, startColumn, endColumn } = range;
  const firstRecord = startRow + 1;

  /** @param row - Physical list or criteria row. @param column - Physical column. @returns An evaluated value or error. */
  function valueAt(row: number, column: number) {
    const value = reader.result({ sheetId, row, column });
    if (value.status === "value" || value.status === "error") return value;
    throw new WorkbookError("calculation-unavailable", "请先计算列表和条件中的公式结果。");
  }

  const headings = new Map<string, number>();
  for (let column = startColumn; column <= endColumn; column++) {
    const key = workbookAdvancedHeading(valueAt(startRow, column));
    if (!key || headings.has(key)) throw new WorkbookError("invalid-input", "列表首行需使用非空且不重复的文本表头。");
    headings.set(key, column);
  }

  // An unmapped formula is an expression evaluated for each record, independent of its cell's cached value.
  const probes: WorkbookFormulaProbe[] = [];
  const groups: ((row: number, matches: readonly boolean[]) => boolean)[][] = [];
  let predicates = 0, characters = 0;
  /** @param column - Physical column of the criterion. @returns The list field of a matching heading. */
  function fieldAt(column: number): number | undefined {
    const header = workbookAdvancedHeading(valueAt(criteria!.startRow, column));
    return header === undefined ? undefined : headings.get(header);
  }
  if (criteria) for (let row = criteria.startRow + 1; row <= criteria.endRow; row++) {
    const group = [];
    for (let column = criteria.startColumn; column <= criteria.endColumn; column++) {
      const input = reader.input({ sheetId, row, column });
      const field = input?.kind === "formula" ? fieldAt(column) : undefined;
      if (input?.kind === "formula" && field === undefined) {
        const formula = copyWorkbookLocalPredicate(input.formula);
        const offset = probes.length;
        for (let record = firstRecord; record <= endRow; record++) {
          const translated = rebaseWorkbookFormula(formula, record - firstRecord, 0);
          characters += translated.length;
          if (probes.length >= workbookTransactionCellLimit || characters > maximumPredicateCharacters) {
            throw new WorkbookError("resource-limit", "逐行公式试算范围过大，请减少公式条件或缩小列表区域。");
          }
          probes.push({ address: { sheetId, row: record, column: startColumn }, formula: translated });
        }
        group.push((record: number, matches: readonly boolean[]) => matches[offset + record - firstRecord] === true);
        continue;
      }
      const test = compileWorkbookAdvancedCondition(valueAt(row, column), reader.dateSystem);
      if (!test) continue;
      const fieldColumn = field ?? fieldAt(column);
      if (fieldColumn === undefined) {
        const title = { sheetId, startRow: criteria.startRow, endRow: criteria.startRow, startColumn: column, endColumn: column };
        throw new WorkbookError("invalid-input", `条件表头 ${formatWorkbookRange(title)} 必须对应列表字段，或在该列填写逐行判断公式。`);
      }
      group.push((record: number) => test(valueAt(record, fieldColumn)));
    }
    if (group.length) { groups.push(group); predicates += group.length; }
  }
  if (predicates * (endRow - startRow) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "请减少条件数量或缩小筛选的列表区域。");
  }

  return {
    probes,
    /** @param matches - Predicate truth in batch order. @returns The original rows to retain. */
    complete(matches) {
      if (matches.length !== probes.length) throw new WorkbookError("calculation-failed", "计算引擎未返回完整的筛选结果。");
      // Match conjunctions and alternatives in list order, preserving typed identifiers for deduplication.
      const rows: number[] = [], seen = new Set<string>();
      for (let row = firstRecord; row <= endRow; row++) {
        if (groups.length && !groups.some(group => group.every(test => test(row, matches)))) continue;
        if (uniqueOnly) {
          const values = [];
          for (let column = startColumn; column <= endColumn; column++) {
            const value = valueAt(row, column);
            values.push(value.status === "error" ? ["error", value.code] : ["value", value.value === "" ? null : value.value]);
          }
          const key = JSON.stringify(values);
          if (seen.has(key)) continue;
          seen.add(key);
        }
        rows.push(row);
      }
      return { headings, rows };
    }
  };
}
