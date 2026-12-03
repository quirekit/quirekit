import { WorkbookError } from "../../model/error";
import type { WorkbookAddress } from "../../model/types";
import type { WorkbookSourceTable } from "../../presentation/table/styles/types";
import type { WorkbookAppearance } from "../../presentation/types";
import type { WorkbookWorksheetIdentity } from "../../structure/types";
import { mapWorkbookNameReferences, workbookDefinedNameLookup } from "../names/references";
import { formatWorkbookNameTarget } from "../names/target";
import type { WorkbookDefinedName } from "../names/types";
import { createWorkbookStructuredFormulaProjection, workbookStructuredTableData } from "./projection";

/** @param table - Native table about to become cells. @param appearance - Its effective layout.
 * @param sheets - Draft worksheet directory. @param names - Actual defined names and their scopes.
 * @returns A formula rewriter limited to bindings owned by this table. */
export function createWorkbookTableConversionRewrite(table: WorkbookSourceTable, appearance: WorkbookAppearance,
  sheets: readonly WorkbookWorksheetIdentity[], names: readonly WorkbookDefinedName[]) {
  const sheet = appearance.sheets.get(table.range.sheetId)!;
  const titles = new Map(sheets.map(({ id, name }) => [id, name]));
  const scope = { ...appearance, sheets: new Map([[table.range.sheetId, { ...sheet, tables: [table] }]]) };
  const project = createWorkbookStructuredFormulaProjection(scope, id => titles.get(id)).project;
  const resolve = workbookDefinedNameLookup(names, sheets);
  const name = table.name.toUpperCase();
  const body = workbookStructuredTableData(table);
  const bodyAddress = body ? formatWorkbookNameTarget({ kind: "range", range: body }, id => titles.get(id)!).slice(1) : "#REF!";

  /** @param formula - Ordinary formula or a rule using a table's name in scope.
   * @param sheetId - Owning worksheet. @returns A formula with the bare table name bound to its data body. */
  function rewriteNames(formula: string, sheetId: string): string {
    if (!formula.toUpperCase().includes(name)) return formula;
    return mapWorkbookNameReferences(formula, ref => {
      if (ref.qualifier !== undefined || ref.name.toUpperCase() !== name || ref.locals.has(name) || resolve(ref.name, sheetId)) return;
      return bodyAddress;
    });
  }

  /** @param formula - Authored formula. @param address - Cell owning the expression.
   * @param localTableId - Owner of a hidden total. @returns Formula with this table's references made explicit. */
  function rewrite(formula: string, address: WorkbookAddress, localTableId?: string): string {
    const converted = project(formula, address, localTableId);
    if (converted === undefined) throw new WorkbookError("command-unavailable", `请先调整「${table.name}」中无法转换的结构化引用。`);
    return rewriteNames(converted, address.sheetId);
  }

  return { rewrite, rewriteNames };
}
