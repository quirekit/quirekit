import { formatWorkbookTableColumn, readWorkbookTableSelectors } from "../../formula/tables/syntax";
import { copyWorkbookCell } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import type { WorkbookCell } from "../../model/types";
import type { WorkbookCellShift } from "../../structure/types";
import type { WorkbookStructuredTable, WorkbookTableAggregation, WorkbookTableTotal, WorkbookTableTotalInput } from "./types";

/** SUBTOTAL variants excluding rows hidden by either filters or manual layout. */
export const workbookTableSubtotalCodes = {
  average: 101, countNums: 102, count: 103, max: 104, min: 105, stdDev: 107, sum: 109, var: 110
} as const satisfies Readonly<Record<WorkbookTableAggregation, number>>;

const aggregations = Object.keys(workbookTableSubtotalCodes) as WorkbookTableAggregation[];
const subtotal = /^=SUBTOTAL\s*\(\s*(\d+)\s*,\s*(.+)\)\s*$/isu;

/** @param value - SpreadsheetML token or UI choice. @returns Whether this is a supported native subtotal. */
export function isWorkbookTableAggregation(value: string): value is WorkbookTableAggregation {
  return Object.hasOwn(workbookTableSubtotalCodes, value);
}

/** @param table - Table with its current column titles. @param column - Physical output column.
 * @param input - Persisted aggregation, formula or label. @returns Canonical visible cell input. */
export function workbookTableTotalCell(table: Pick<WorkbookStructuredTable, "range" | "columns">, column: number, input: WorkbookTableTotalInput): WorkbookCell {
  if (input.kind === "label") return copyWorkbookCell({ kind: "value", value: input.text })!;
  if (input.kind === "formula") return copyWorkbookCell({ kind: "formula", formula: input.formula })!;
  const title = table.columns[column - table.range.startColumn]!;
  const field = formatWorkbookTableColumn(title, { nested: false });
  return { kind: "formula", formula: `=SUBTOTAL(${workbookTableSubtotalCodes[input.aggregation]},[${field}])` };
}

/** @param table - Table currently owning the total cell. @param column - Physical column.
 * @param cell - Current cell input. @returns Losslessly representable native column setting, if any. */
export function workbookTableTotalInput(table: Pick<WorkbookStructuredTable, "name" | "range" | "columns">, column: number,
  cell: WorkbookCell | null): WorkbookTableTotalInput | undefined {
  if (cell?.kind === "value" && typeof cell.value === "string" && !cell.textRuns?.length) return { kind: "label", text: cell.value };
  if (cell?.kind !== "formula") return;
  const match = subtotal.exec(cell.formula);
  if (match) {
    const aggregation = aggregations.find(name => workbookTableSubtotalCodes[name] === Number(match[1]));
    const reference = match[2]!.trim();
    const opening = reference.indexOf("[");
    const owner = reference.slice(0, opening).toUpperCase();
    const selector = opening >= 0 && readWorkbookTableSelectors(reference.slice(opening));
    const title = table.columns[column - table.range.startColumn];
    if (aggregation && selector && (!owner || owner === table.name.toUpperCase()) && !selector.last
      && selector.sections.length === 1 && selector.sections[0] === "data" && selector.first?.name.toUpperCase() === title?.toUpperCase()) {
      return { kind: "aggregate", aggregation };
    }
  }
  return { kind: "formula", formula: cell.formula };
}

/** @param table - Table geometry before or after changing totals visibility. @param shift - Claimed totals shift.
 * @returns Whether it opens or closes exactly the row immediately below that table's body. */
export function workbookTableOwnsTotalsShift(table: Pick<WorkbookStructuredTable, "range" | "totals"> & { readonly id?: string | undefined },
  shift: WorkbookCellShift): boolean {
  const { range } = table;
  return Boolean(shift.totalsTableId && shift.totalsTableId === table.id && range.sheetId === shift.sheetId
    && shift.startColumn === range.startColumn && shift.endColumn === range.endColumn && shift.startRow === shift.endRow
    && shift.startRow === range.endRow + Number(!table.totals));
}

/** @param table - Native table containing a remembered hidden configuration.
 * @returns Detached ordered values for serialization and history. */
export function copyWorkbookHiddenTotals(table: WorkbookStructuredTable): readonly WorkbookTableTotal[] | undefined {
  const entries = table.hiddenTotals;
  if (entries === undefined) return;
  if (!Array.isArray(entries) || table.totals || entries.length > table.columns.length) {
    throw new WorkbookError("invalid-input", "汇总配置只能随隐藏的汇总行保存。");
  }
  const found = new Set<number>();
  const totals = entries.map(entry => {
    const { column, input } = entry;
    if (!Number.isSafeInteger(column) || column < table.range.startColumn || column > table.range.endColumn
      || found.has(column) || !input || (input.kind === "aggregate" ? !isWorkbookTableAggregation(input.aggregation)
        : input.kind === "label" ? typeof input.text !== "string" : input.kind !== "formula" || typeof input.formula !== "string")) {
      throw new WorkbookError("invalid-input", "请选择有效的汇总列和统计方式。");
    }
    workbookTableTotalCell(table, column, input);
    found.add(column);
    return Object.freeze({ column, input: Object.freeze({ ...input }) });
  }).sort((left, right) => left.column - right.column);
  return totals.length ? Object.freeze(totals) : undefined;
}

/** @param first - Stored configuration, if any. @param second - Proposed configuration.
 * @returns Whether both remember the same table totals. */
export function sameWorkbookHiddenTotals(first: readonly WorkbookTableTotal[] = [], second: readonly WorkbookTableTotal[] = []): boolean {
  return first === second || first.length === second.length && first.every(({ column, input }, index) => {
    const current = second[index]!;
    if (current.column !== column || current.input.kind !== input.kind) return false;
    if (input.kind === "aggregate") return current.input.kind === "aggregate" && current.input.aggregation === input.aggregation;
    if (input.kind === "formula") return current.input.kind === "formula" && current.input.formula === input.formula;
    return current.input.kind === "label" && current.input.text === input.text;
  });
}
