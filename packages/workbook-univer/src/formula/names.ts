import type { IDefinedNameMapItem } from "@univerjs/engine-formula";
import { createWorkbookStructuredFormulaProjection, formatWorkbookLocalBindings, formatWorkbookNameTarget, formatWorkbookSpillReferences, mapWorkbookNameReferences,
  workbookDefinedNameLookup, workbookStructuredTableData, type WorkbookAddress, type WorkbookAppearance, type WorkbookCalculationSource, type WorkbookCell } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { toUniverCell } from "../cells";
import { projectExcelFormula } from "./excel/projection";

/** @param snapshot - Canonical calculation checkpoint. @param appearance - Retained table definitions at the same revision.
 * @param projectExternal - Resolves standard external references against the instance's offline source data.
 * @returns Univer's name records and authoring-to-calculation projection. */
export function createUniverDefinedNames(snapshot: Pick<WorkbookCalculationSource, "sheets" | "definedNames">, appearance: WorkbookAppearance | undefined,
  projectExternal: (formula: string) => string) {
  const names = snapshot.definedNames ?? [];
  const occupied = new Set(names.map(({ name }) => name.toUpperCase()));
  const sheets = new Map(snapshot.sheets.map(({ id, name }) => [id, name]));
  const resolve = workbookDefinedNameLookup(names, snapshot.sheets);
  const catalog: IDefinedNameMapItem = {};
  const tables = createWorkbookStructuredFormulaProjection(appearance, id => sheets.get(id));
  const localAliases = new Map<string, string>();
  const spillExpressions = new Map<string, string>();
  let serial = 0;
  for (const entry of names) {
    const expression = formatWorkbookNameTarget(entry.target, id => sheets.get(id)!);
    const formulaOrRefString = entry.target.kind === "range" && !entry.target.spill ? expression.slice(1)
      : formatWorkbookSpillReferences(projectExcelFormula(expression), "function").formula;
    if (entry.target.kind === "range" && entry.target.spill) spillExpressions.set(entry.id, formulaOrRefString.slice(1));
    let name = entry.name;
    if (entry.scopeSheetId) {
      // The native resolver may fall back to a local definition from another sheet. Register
      // a private workbook alias and project every direct use resolved in the canonical scope.
      do { name = "_QuireKit_Local_" + uuidv4().replaceAll("-", ""); } while (occupied.has(name.toUpperCase()));
      localAliases.set(entry.id, name);
      occupied.add(name.toUpperCase());
    }
    const id = "name-" + serial++;
    catalog[id] = { id, name, formulaOrRefString, ...(entry.scopeSheetId || entry.hidden ? { hidden: true } : {}) };
  }
  for (const table of tables.tables) {
    if (!sheets.has(table.range.sheetId) || occupied.has(table.name.toUpperCase())) continue;
    const range = workbookStructuredTableData(table);
    const id = "table-" + serial++;
    catalog[id] = { id, name: table.name, formulaOrRefString: range
      ? formatWorkbookNameTarget({ kind: "range", range }, id => sheets.get(id)!).slice(1) : "=#REF!", hidden: true };
  }
  /** @param sheetId - Formula's owner. @param source - Authored formula. @param address - Optional evaluation point.
   * @returns Formula with scoped names and structured references projected. */
  function formula(sheetId: string, source: string, address?: WorkbookAddress): string {
    const projected = tables.project(projectExcelFormula(source), address) ?? "=#REF!";
    const scoped = !names.length || !localAliases.size && !spillExpressions.size && !projected.includes("!") ? projected : mapWorkbookNameReferences(projected, ref => {
      const name = resolve(ref.name, sheetId, ref.qualifier);
      return name ? spillExpressions.get(name.id) ?? localAliases.get(name.id) : ref.qualifier ? "#NAME?" : undefined;
    });
    return formatWorkbookLocalBindings(formatWorkbookSpillReferences(projectExternal(scoped), "function").formula, "expression");
  }
  return {
    catalog, formula,
    /** @param address - Owner of an expression. @param source - Authored formula.
     * @returns The native source expression when the workbook has names bound to arrays. */
    arrayFormula(address: WorkbookAddress, source: string) {
      return spillExpressions.size || tables.tables.length ? formula(address.sheetId, source, address) : source;
    },
    /** @param address - Formula's owner. @param input - Canonical cell. @returns Projection with scoped names resolved. */
    cell(address: WorkbookAddress, input: WorkbookCell | null) {
      return toUniverCell(input?.kind === "formula" ? { kind: "formula", formula: formula(address.sheetId, input.formula, address) } : input);
    }
  };
}
