import type { WorkbookStructuredTable } from "../../../data/structured-table/types";
import { copyWorkbookStructuredTable, isWorkbookTableHeading } from "../../../data/structured-table/model";
import { createWorkbookStructuredTableRewrite } from "../../../formula/tables/rewrite";
import { workbookRangesOverlap } from "../../../model/range";
import { WorkbookError } from "../../../model/error";
import type { WorkbookAddress, WorkbookRange } from "../../../model/types";
import { draftCellKey, type createWorkbookOverlay } from "../../overlay";
import type { workbookOverlayRange } from "../../overlay-range";

/** @param overlay - Sparse inputs after this command. @param range - Native rectangle whose first row owns the titles.
 * @returns Literal titles normalized together and written back to their physical heading cells. */
export function writeWorkbookTableHeadings(overlay: ReturnType<typeof createWorkbookOverlay>,
  { sheetId, startRow: row, startColumn, endColumn }: WorkbookRange): readonly string[] {
  const columns: (string | undefined)[] = [];
  const used = new Set<string>();
  for (let column = startColumn; column <= endColumn; column++) {
    const { input } = overlay.get({ sheetId, row, column });
    if (input && input.kind !== "value") {
      throw new WorkbookError("invalid-input", "表头请使用文字或留空，公式和图片应放在数据区。");
    }
    const value = input?.value;
    const title = typeof value === "boolean" ? value ? "TRUE" : "FALSE" : value === undefined ? "" : String(value);
    if (!title.trim()) { columns.push(undefined); continue; }
    if (!isWorkbookTableHeading(title)) throw new WorkbookError("invalid-input", "列标题最多可用 255 个字符。");
    const key = title.toUpperCase();
    if (used.has(key)) throw new WorkbookError("invalid-input", "请为首行使用互不重复的列标题。");
    used.add(key);
    columns.push(title);
  }

  // Reserve all explicit labels before filling blanks so a paste can change several headings together.
  let nextDefault = 1;
  return columns.map((provided, index) => {
    let title = provided;
    if (title === undefined) {
      let label = Math.max(index + 1, nextDefault);
      while (used.has(`COLUMN${label}`)) label++;
      title = `Column${label}`;
      nextDefault = label + 1;
    }
    const cell = overlay.get({ sheetId, row, column: startColumn + index });
    if (cell.input?.kind !== "value" || cell.input.value !== title) {
      overlay.set({ ...cell, input: { kind: "value", value: title } });
    }
    return title;
  });
}

/**
 * Wraps authored cell writes that intersect table headings so titles and references update in the same edit.
 * @param overlay - Current sparse edit.
 * @param tables - Tables present before the command writes any cells.
 * @param save - Updates the draft with the normalized column titles.
 * @param rewriteFormulas - Rewrites references to changed titles while preserving formulas authored in the same command.
 * @returns Ordered heading preparation and reconciliation for one command.
 */
export function createWorkbookTableHeadingEditor(
  overlay: ReturnType<typeof createWorkbookOverlay>, tables: () => Iterable<WorkbookStructuredTable>,
  save: (table: WorkbookStructuredTable) => void,
  rewriteFormulas: (rewrites: readonly ReturnType<typeof createWorkbookStructuredTableRewrite>[], authored: (address: WorkbookAddress) => boolean) => void
) {
  /** @param command - Authored input operation. @param target - Its exact write rectangle. @param inputs - Original cell lane.
   * @returns Wrapped inputs where the command can edit an owned header. */
  return function headings(command: string, target: WorkbookRange, inputs: ReturnType<typeof workbookOverlayRange>) {
    if (!["setCells", "pasteCells", "clearCells", "replaceMatchingCells", "replaceCellText"].includes(command)) return;
    const rows = new Map<number, WorkbookStructuredTable[]>();
    for (const table of tables()) {
      const row = table.range.startRow;
      if (!table.header || row < target.startRow || row > target.endRow || !workbookRangesOverlap(table.range, target)) continue;
      const local = rows.get(row) ?? [];
      local.push(table);
      rows.set(row, local);
    }
    if (!rows.size) return;
    const touched = new Set<WorkbookStructuredTable>(), authored = new Set<number>();
    return {
      inputs: {
        ...inputs,
        /** @param row - Written row. @param column - Written column. @param input - Proposed contents. @param hyperlink - Optional link on the input. */
        set(row, column, input, hyperlink) {
          inputs.set(row, column, input, hyperlink);
          if (input?.kind === "formula") authored.add(draftCellKey({ row, column }));
          const table = rows.get(row)?.find(({ range }) => column >= range.startColumn && column <= range.endColumn);
          if (table) touched.add(table);
        }
      } satisfies ReturnType<typeof workbookOverlayRange>,
      /** @returns Whether the actual column titles changed after the complete input command. */
      apply(): boolean {
        const rewrites: ReturnType<typeof createWorkbookStructuredTableRewrite>[] = [];
        for (const before of touched) {
          const columns = writeWorkbookTableHeadings(overlay, before.range);
          if (columns.every((column, index) => column === before.columns[index])) continue;
          const after = copyWorkbookStructuredTable({ ...before, columns });
          save(after);
          rewrites.push(createWorkbookStructuredTableRewrite(before, after));
        }
        if (!rewrites.length) return false;
        rewriteFormulas(rewrites, address => address.sheetId === target.sheetId && authored.has(draftCellKey(address)));
        return true;
      }
    };
  };
}
