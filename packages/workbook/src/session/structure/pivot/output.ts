import { workbookPivotDisplayNumberFormat } from "../../../data/pivot/display/model";
import { planWorkbookPivot } from "../../../data/pivot/plan";
import type { WorkbookPivotPlan, WorkbookPivotResultValue, WorkbookPivotTable } from "../../../data/pivot/types";
import { WorkbookError } from "../../../model/error";
import type { WorkbookAddress, WorkbookCell, WorkbookRange } from "../../../model/types";
import { patchWorkbookCellFormat } from "../../../presentation/format";
import type { createWorkbookOverlay } from "../../overlay";

/** @param range - An owned result region. @param address - Grid position. @returns Whether the position belongs to the region. */
function contains(range: WorkbookRange | undefined, { sheetId, row, column }: WorkbookAddress): boolean {
  return Boolean(range?.sheetId === sheetId && row >= range.startRow && row <= range.endRow
    && column >= range.startColumn && column <= range.endColumn);
}

/** @param range - Bounded rectangle. @returns Positions in sheet order. */
function* addresses({ sheetId, startRow, endRow, startColumn, endColumn }: WorkbookRange): Iterable<WorkbookAddress> {
  for (let row = startRow; row <= endRow; row++) {
    for (let column = startColumn; column <= endColumn; column++) yield { sheetId, row, column };
  }
}

/** @param plan - Report layout or none. @param address - Target cell. @returns The measure's automatic number format. */
function numberFormat(plan: WorkbookPivotPlan | undefined, { sheetId, row, column }: WorkbookAddress): string | undefined {
  if (!plan || plan.output.sheetId !== sheetId || plan.cells[row - plan.output.startRow]?.[column - plan.output.startColumn] == null) return;
  const rowEntry = plan.rowEntries[row - plan.tableRange.startRow - plan.headerRows];
  const columnEntry = plan.columnEntries[column - plan.tableRange.startColumn - plan.labelColumns];
  if (rowEntry && columnEntry) {
    return workbookPivotDisplayNumberFormat(plan.layout.values[rowEntry.measure ?? columnEntry.measure ?? 0]!.display);
  }
}

/** @param plan - Report layout or none. @param address - Affected cell. @returns Its compact row indentation. */
function indent(plan: WorkbookPivotPlan | undefined, { sheetId, row, column }: WorkbookAddress): number {
  if (!plan?.compactLabels || plan.output.sheetId !== sheetId || column - plan.tableRange.startColumn !== plan.compactLabels.column) return 0;
  return plan.compactLabels.indents[row - plan.tableRange.startRow - plan.headerRows] ?? 0;
}

/** @param value - Generated scalar or native error. @returns Canonical worksheet input. */
function resultInput(value: WorkbookPivotResultValue): WorkbookCell | null {
  if (value === null || typeof value === "object") return value;
  return Object.freeze({ kind: "value", value });
}

/** @param overlay - Detached document. @param previous - Report that owned the old rectangle.
 * @param next - Generated result, or omitted to clear it. */
export function writeWorkbookPivotOutput(overlay: ReturnType<typeof createWorkbookOverlay>, previous?: WorkbookPivotTable, next?: WorkbookPivotPlan): void {
  const priorRange = previous?.output;
  // Layout positions own the generated number formats and compact hierarchy indentation.
  const prior = previous && (previous.reportLayout?.form === "compact"
    || previous.values.some(({ display }) => workbookPivotDisplayNumberFormat(display)))
    ? planWorkbookPivot(previous.cache, previous, { sheetId: previous.output.sheetId,
      row: previous.output.startRow, column: previous.output.startColumn }) : undefined;
  /** @param address - Existing or future result cell. @param value - Stored result at this address. */
  function write(address: WorkbookAddress, value: WorkbookPivotResultValue): void {
    const cell = overlay.get(address);
    const after = numberFormat(next, address), before = numberFormat(prior, address);
    const nextIndent = indent(next, address), previousIndent = indent(prior, address);
    if (!cell.input && !cell.hyperlink && value === null) return;
    const format = after !== before || nextIndent !== previousIndent ? patchWorkbookCellFormat(cell.format, {
      ...(after !== before && { numberFormat: after ?? "General" }),
      ...(nextIndent !== previousIndent && { indent: nextIndent })
    }) : cell.format;
    overlay.set({ ...cell, input: resultInput(value), format, hyperlink: null });
  }
  // Reserve the full area before any writes. Even empty intersections belong to another
  // input or report if their coordinates overlap its owned region.
  if (next) {
    for (const address of addresses(next.output)) {
      if (contains(priorRange, address)) continue;
      const cell = overlay.get(address);
      if (cell.input || cell.hyperlink) throw new WorkbookError("invalid-input", "透视表结果将覆盖已有数据，请选择空白区域。");
    }
  }
  if (priorRange) {
    for (const address of addresses(priorRange)) if (!contains(next?.output, address)) write(address, null);
  }
  if (next) {
    for (const address of addresses(next.output)) write(address,
      next.cells[address.row - next.output.startRow]![address.column - next.output.startColumn]!);
  }
}
