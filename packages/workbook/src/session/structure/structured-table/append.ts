import { copyWorkbookStructuredTable } from "../../../data/structured-table/model";
import { resizeWorkbookStructuredTableSorts } from "../../../data/structured-table/sort";
import type { WorkbookStructuredTable } from "../../../data/structured-table/types";
import { indexWorkbookRanges } from "../../../model/range-index";
import { workbookRangesOverlap } from "../../../model/range";
import type { WorkbookAddress, WorkbookCell, WorkbookRange } from "../../../model/types";

/** Observes just the part of an input rectangle that can append rows to a native table.
 * @param target - A single command's actual containing rectangle.
 * @param tables - Native tables in the draft at the start of the command.
 * @param read - Looks up a definition after any heading edits from the same command.
 * @param apply - Checks and stages the new definition together with the input writes.
 * @returns An observer for command input and an operation to settle its table ranges. */
export function trackWorkbookTableAppends(target: WorkbookRange, tables: Iterable<WorkbookStructuredTable>,
  read: (id: string) => WorkbookStructuredTable | undefined, apply: (table: WorkbookStructuredTable, added: WorkbookRange) => void) {
  const candidates = [...tables].flatMap(({ id, range, header, totals }) => {
    const startRow = range.endRow + 1;
    const bounds = { ...range, startRow, endRow: target.endRow };
    if (!header || totals || startRow < target.startRow || startRow > target.endRow || !workbookRangesOverlap(bounds, target)) return [];
    return [{ id, bounds, rows: new Map<number, boolean>() }];
  });
  if (!candidates.length) return;
  const scan = indexWorkbookRanges(candidates, candidate => candidate.bounds);

  return {
    /** @param address - Input supplied by this command. @param input - New value or cleared cell.
     * @param changed - Whether the input value differs from its previous value. */
    record({ sheetId, row, column }: WorkbookAddress, input: WorkbookCell | null, changed: boolean): void {
      const hasNewInput = changed && input !== null && (input.kind !== "value" || input.value !== "");
      scan({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }, ({ rows }) => {
        rows.set(row, hasNewInput || rows.get(row) === true);
        return false;
      });
    },
    /** Settles table extents after all actual writes, including blank rows within one paste. */
    apply(): void {
      for (const { id, bounds, rows } of candidates) {
        const first = bounds.startRow;
        let endRow = first - 1;
        // Pasted blank rows may connect records, but unaddressed rows end the written strip.
        for (let row = first; rows.has(row); row++) if (rows.get(row)) endRow = row;
        if (endRow < first) continue;
        const before = read(id);
        if (!before) continue;
        const range = { ...before.range, endRow };
        const next = { ...before, range, filter: before.filter && { ...before.filter, range } };
        apply(copyWorkbookStructuredTable({ ...next, sorts: resizeWorkbookStructuredTableSorts(before.sorts, next) }), { ...bounds, endRow });
      }
    }
  };
}
