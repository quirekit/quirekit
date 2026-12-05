import { copyWorkbookCell } from "../../../model/cell";
import { copyWorkbookStructuredTable } from "../../../data/structured-table/model";
import type { WorkbookCalculatedTableColumnOptions, WorkbookStructuredTable } from "../../../data/structured-table/types";
import { workbookStructuredTableData } from "../../../formula/tables/projection";
import { rewriteWorkbookTableLaneFormula, workbookOwnedTableFormulaKey } from "../../../formula/tables/syntax";
import { WorkbookError } from "../../../model/error";
import { parseWorkbookColumn, workbookRangeContains, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../../model/types";
import type { WorkbookAxisMove, WorkbookAxisSplice, WorkbookCellShift } from "../../../structure/types";
import type { createWorkbookOverlay } from "../../overlay";
import type { WorkbookDraftSource } from "../../types";
import { rewriteWorkbookMovementFormula } from "../axis";

/** @param formula - Data-body formula at its first row. @param offset - Rows from that anchor.
 * @param translate - Workbook's A1 translator. @returns Formula bound to the requested row. */
function formulaAtRow(formula: string, offset: number, translate: WorkbookDraftSource["translate"]): string {
  return offset === 0 ? formula : rewriteWorkbookTableLaneFormula(formula, input => translate(input, offset, 0));
}

/** @param formula - Current cell formula. @param previous - Bound expression from the old template.
 * @param tableName - Its owning native table. @returns Whether this input still follows that template. */
function followsTemplate(formula: string, previous: string, tableName: string): boolean {
  return formula === previous || formula.includes("[") && previous.includes("[")
    && workbookOwnedTableFormulaKey(formula, tableName) === workbookOwnedTableFormulaKey(previous, tableName);
}

/** @param table - Current native table. @param target - An address in it. @param options - Requested formula templates.
 * @param overlay - Current cell inputs. @param translate - Workbook's A1 translator.
 * @param authorize - Records and checks the write grant for the native definition.
 * @returns The updated table and whether any data cells were written. */
export function editWorkbookCalculatedColumns(table: WorkbookStructuredTable | undefined, target: WorkbookRange,
  options: WorkbookCalculatedTableColumnOptions, overlay: ReturnType<typeof createWorkbookOverlay>,
  translate: WorkbookDraftSource["translate"], authorize: (range: WorkbookRange) => void) {
  if (!table || !workbookRangeContains(table.range, target)) throw new WorkbookError("invalid-input", "请选择原生表内的地址来设置计算列。");
  const data = workbookStructuredTableData(table);
  const formulas = new Map(table.calculatedColumns?.map(({ column, formula }) => [column, formula]));
  const seen = new Set<number>();
  const changes = options.columns.flatMap(({ column, formula, replaceExisting }) => {
    const index = parseWorkbookColumn(column);
    if (index < table.range.startColumn || index > table.range.endColumn || seen.has(index)) {
      throw new WorkbookError("invalid-input", "请为每个表内列提供唯一的计算公式设置。");
    }
    seen.add(index);
    const previous = formulas.get(index);
    if ((previous ?? null) === formula && !(formula && replaceExisting)) return [];
    if (formula === null) formulas.delete(index);
    else formulas.set(index, formula);
    return [{ column: index, previous, formula, replaceExisting }];
  });
  if (!changes.length) return { definition: table, changedInputs: false };
  const filled = changes.filter(change => change.formula !== null);
  if (data && (data.endRow - data.startRow + 1) * filled.length > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "本次计算列涉及的格数超过事务上限，请减少要填充的列或数据行。");
  }
  const definition = copyWorkbookStructuredTable({ ...table, calculatedColumns: [...formulas].map(([column, formula]) => ({ column, formula })) });
  authorize(table.range);

  // Determine which rows still follow the old formula before writing any replacement.
  let changedInputs = false;
  if (data) for (const { column, previous, formula, replaceExisting } of filled) {
    for (let row = data.startRow; row <= data.endRow; row++) {
      const cell = overlay.get({ sheetId: data.sheetId, row, column });
      const offset = row - data.startRow;
      const currentFormula = cell.input?.kind === "formula" ? cell.input.formula : undefined;
      if (!replaceExisting) {
        const follows = previous === undefined ? !cell.input && !cell.hyperlink
          : currentFormula !== undefined && followsTemplate(currentFormula, formulaAtRow(previous, offset, translate), table.name);
        if (!follows) continue;
      }
      const next = formulaAtRow(formula!, offset, translate);
      if (currentFormula === next) continue;
      overlay.set({ ...cell, input: copyWorkbookCell({ kind: "formula", formula: next }) });
      changedInputs = true;
    }
  }
  return { definition, changedInputs };
}

/** @param table - Table after the range has grown. @param startRow - First newly included row.
 * @param overlay - Same draft as the input that expanded the table. @param translate - Canonical formula offset operation.
 * @returns Whether new formulas were written. */
export function writeWorkbookCalculatedTableRows(table: Pick<WorkbookStructuredTable, "range" | "header" | "totals" | "calculatedColumns">,
  startRow: number, overlay: ReturnType<typeof createWorkbookOverlay>, translate: WorkbookDraftSource["translate"]): boolean {
  const { range, header, totals, calculatedColumns } = table;
  if (!calculatedColumns?.length) return false;
  const anchor = range.startRow + Number(header);
  const last = range.endRow - Number(totals);
  let wrote = false;
  // Only new empty formula slots are initialized. Literal or formula exceptions and links remain cell inputs.
  for (let row = Math.max(startRow, anchor); row <= last; row++) for (const { column, formula } of calculatedColumns) {
    const cell = overlay.get({ sheetId: range.sheetId, row, column });
    if (cell.input || cell.hyperlink) continue;
    const translated = formulaAtRow(formula, row - anchor, translate);
    overlay.set({ ...cell, input: copyWorkbookCell({ kind: "formula", formula: translated }) });
    wrote = true;
  }
  return wrote;
}

/** @param overlay - Current worksheet directory. @param source - Canonical formula rewrite service.
 * @param list - Live native table definitions. @param save - Authorizes and stages a changed declaration.
 * @returns Formula template rewrites shared by the structural commands. */
export function createWorkbookCalculatedColumnRewriter(overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource,
  list: () => Iterable<WorkbookStructuredTable>, save: (table: WorkbookStructuredTable) => void) {
  /** @param rewrite - Binding operation used on a declaration at its first data row. */
  function rewriteColumnFormulas(rewrite: (formula: string, anchor: WorkbookAddress, tableId: string) => string): void {
    const sheets = new Set(overlay.worksheetList().map(({ id }) => id));
    for (const table of list()) {
      const { id, range, header, calculatedColumns } = table;
      if (!calculatedColumns?.length || !sheets.has(range.sheetId)) continue;
      const row = range.startRow + Number(header);
      const entries = calculatedColumns.map(entry => {
        const formula = rewrite(entry.formula, { sheetId: range.sheetId, row, column: entry.column }, id);
        return formula === entry.formula ? entry : { ...entry, formula };
      });
      if (entries.some((entry, index) => entry !== calculatedColumns[index])) save(copyWorkbookStructuredTable({ ...table, calculatedColumns: entries }));
    }
  }

  return {
    rewriteColumnFormulas,
    /** @param edit - Worksheet position change. @param sheetName - Name of its worksheet.
     * @param replace - Whether references to overwritten cells may become invalid. */
    relocateColumnFormulas(edit: WorkbookAxisMove | WorkbookAxisSplice | WorkbookCellShift, sheetName: string, replace = false) {
      rewriteColumnFormulas((formula, { sheetId }) =>
        rewriteWorkbookMovementFormula(source, edit, formula, overlay.sheetName(sheetId), sheetName, replace));
    }
  };
}
