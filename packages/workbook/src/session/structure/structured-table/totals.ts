import { copyWorkbookStructuredTable } from "../../../data/structured-table/model";
import { workbookTableTotalCell, workbookTableTotalInput } from "../../../data/structured-table/totals";
import type { WorkbookStructuredTable, WorkbookTableTotal, WorkbookTableTotalInput, WorkbookTableTotalsOptions } from "../../../data/structured-table/types";
import { workbookStructuredTableData } from "../../../formula/tables/projection";
import type { createWorkbookStructuredTableRewrite } from "../../../formula/tables/rewrite";
import { WorkbookError } from "../../../model/error";
import { parseWorkbookColumn, workbookRangeContains, workbookRows } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import type { createWorkbookOverlay } from "../../overlay";

/** @param before - Current definition from the draft. @param target - An address in that table.
 * @param options - Visibility and selected aggregate functions. @param overlay - Sparse current cell inputs.
 * @param authorize - Write permission on actual cells. @param shift - Moves the table's full lane below its data body.
 * @returns The next table definition and a flag indicating whether cells were touched. */
export function editWorkbookTableTotals(before: WorkbookStructuredTable | undefined, target: WorkbookRange, options: WorkbookTableTotalsOptions,
  overlay: ReturnType<typeof createWorkbookOverlay>, authorize: (scopes: readonly WorkbookRange[]) => void,
  shift: (range: WorkbookRange, direction: "down" | "up", id: string) => void) {
  const data = before && workbookStructuredTableData(before);
  if (!before?.header || !data || !workbookRangeContains(before.range, target)) {
    throw new WorkbookError("invalid-input", "请选择有表头及数据行的原生表，并使用表内地址。");
  }
  const visible = options.visible ?? before.totals;
  const row = data.endRow + 1;
  if (row >= workbookRows) throw new WorkbookError("command-unavailable", "工作表末行下方没有空间添加汇总行。");
  if (!visible && options.columns?.length) throw new WorkbookError("invalid-input", "显示汇总行后再选择列的统计方式。");
  const fields = new Map<number, WorkbookTableTotalInput | null>();
  for (const entry of options.columns ?? []) {
    const column = parseWorkbookColumn(entry.column);
    if (column < data.startColumn || column > data.endColumn || fields.has(column)) {
      throw new WorkbookError("invalid-input", "请为表内列选择唯一的汇总方式。");
    }
    fields.set(column, entry.aggregation === "none" ? null : { kind: "aggregate", aggregation: entry.aggregation });
  }
  if (visible === before.totals && !fields.size) return { definition: before, changedInputs: false };
  const range = { ...data, startRow: row, endRow: row };
  const { sheetId } = range;
  if (!visible) {
    const hiddenTotals: WorkbookTableTotal[] = [];
    for (let column = data.startColumn; column <= data.endColumn; column++) {
      const { input, hyperlink } = overlay.get({ sheetId, row, column });
      if (!input && !hyperlink) continue;
      const setting = workbookTableTotalInput(before, column, input);
      if (!setting || hyperlink) throw new WorkbookError("command-unavailable", "隐藏汇总行前，请将其中的内容改为普通文本标签或公式。");
      hiddenTotals.push({ column, input: setting });
    }
    shift(range, "up", before.id);
    return { changedInputs: true, definition: copyWorkbookStructuredTable({ ...before, totals: false,
      range: { ...before.range, endRow: data.endRow }, hiddenTotals }) };
  }

  // Restore the previous input after opening its lane. Explicit choices take precedence over remembered inputs.
  const opening = !before.totals;
  if (opening) {
    shift(range, "down", before.id);
    for (const entry of before.hiddenTotals ?? []) if (!fields.has(entry.column)) fields.set(entry.column, entry.input);
  }
  const definition = opening ? copyWorkbookStructuredTable({ ...before, totals: true, range: { ...before.range, endRow: row },
    hiddenTotals: undefined }) : before;
  for (const [column, setting] of fields) {
    if (!opening) authorize([{ ...range, startColumn: column, endColumn: column }]);
    const address = { sheetId, row, column };
    overlay.set({ ...overlay.get(address), input: setting && workbookTableTotalCell(definition, column, setting), hyperlink: null });
  }
  return { definition, changedInputs: opening || fields.size > 0 };
}

/** @param table - Definition after the edit, including the remembered inputs.
 * @param rewrites - Revised table bindings in the same draft. @returns Definition with mapped hidden formulas. */
export function rewriteWorkbookHiddenTableTotals(table: WorkbookStructuredTable,
  rewrites: readonly ReturnType<typeof createWorkbookStructuredTableRewrite>[]): WorkbookStructuredTable {
  const { range, hiddenTotals } = table;
  if (!hiddenTotals?.length) return table;
  const entries = hiddenTotals.map(entry => {
    if (entry.input.kind !== "formula") return entry;
    const address = { sheetId: range.sheetId, row: range.endRow + 1, column: entry.column };
    const formula = rewrites.reduce((value, rewrite) => rewrite(value, address, table.id), entry.input.formula);
    return formula === entry.input.formula ? entry : { ...entry, input: { kind: "formula" as const, formula } };
  });
  return entries.some((entry, index) => entry !== hiddenTotals[index])
    ? copyWorkbookStructuredTable({ ...table, hiddenTotals: entries }) : table;
}
