import type { WorkbookStructuredTable } from "../../../data/structured-table/types";
import type { createWorkbookStructuredTableRewrite } from "../../../formula/tables/rewrite";
import { copyWorkbookCell } from "../../../model/cell";
import type { WorkbookAddress, WorkbookRange } from "../../../model/types";
import { worksheetWriteRange } from "../../../structure/worksheets";
import type { createWorkbookOverlay } from "../../overlay";
import type { WorkbookDraftSource } from "../../types";
import type { createWorkbookCalculatedColumnRewriter } from "./calculated";
import { rewriteWorkbookHiddenTableTotals } from "./totals";

/** @param overlay - Current worksheet cells. @param source - Write authorization.
 * @param scopes - Additional ranges authorized again at publication. @param list - Current native definitions.
 * @param save - Stages a changed definition. @param rewriteColumns - Rewrites persisted calculated formulas.
 * @returns The formula update shared by edits to a table's name, columns or range. */
export function createWorkbookTableBindingRewriter(overlay: ReturnType<typeof createWorkbookOverlay>, source: Pick<WorkbookDraftSource, "authorize">,
  scopes: WorkbookRange[], list: () => Iterable<WorkbookStructuredTable>, save: (table: WorkbookStructuredTable) => void,
  rewriteColumns: ReturnType<typeof createWorkbookCalculatedColumnRewriter>["rewriteColumnFormulas"]) {
  /** @param rewrites - Bindings changed by one command. @param authored - Newly supplied formulas that use the final titles. */
  return function rewriteFormulas(rewrites: readonly ReturnType<typeof createWorkbookStructuredTableRewrite>[],
    authored?: (address: WorkbookAddress) => boolean): void {
    // Only a changed binding opens the sparse workbook scan. Formats and links stay on their original cells.
    for (const { id: sheetId } of overlay.worksheetList()) for (const { row, column, input } of overlay.inputsInRange(worksheetWriteRange(sheetId))) {
      if (input.kind !== "formula") continue;
      const address = { sheetId, row, column };
      if (authored?.(address)) continue;
      const formula = rewrites.reduce((value, rewrite) => rewrite(value, address), input.formula);
      if (formula === input.formula) continue;
      if (!overlay.hasCreatedSheet(sheetId)) {
        const scope = { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
        source.authorize([scope]);
        scopes.push(scope);
      }
      overlay.set({ ...overlay.get(address), input: copyWorkbookCell({ kind: "formula", formula }) });
    }
    for (const table of list()) {
      const next = rewriteWorkbookHiddenTableTotals(table, rewrites);
      if (next === table) continue;
      source.authorize([table.range]);
      scopes.push(table.range);
      save(next);
    }
    rewriteColumns((formula, address, id) => rewrites.reduce((value, rewrite) => rewrite(value, address, id), formula));
  };
}
