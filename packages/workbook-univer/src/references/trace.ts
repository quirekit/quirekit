import type { ICalculateFormulaService, IDependencyManagerService } from "@univerjs/engine-formula";
import type { WorkbookFormulaTraceDirection, WorkbookRange } from "@quirekit/workbook";

/** @param engine - Public dependency API of the headless calculation engine.
 * @param dependencies - Native index of formulas attached to authored cell positions.
 * @param unitId - Native workbook identity. @param sheets - Current worksheet identities.
 * @returns A reader for registered normal-formula dependencies in this workbook. */
export function createUniverFormulaTrace(engine: ICalculateFormulaService, dependencies: IDependencyManagerService,
  unitId: string, sheets: ReadonlySet<string>) {
  /** @param target - Canonical worksheet and coordinates. @param direction - Direct edge direction.
   * @returns Workbook ranges without native reference flags or foreign workbook nodes. */
  return async function traceFormula(target: WorkbookRange, direction: WorkbookFormulaTraceDirection): Promise<readonly WorkbookRange[]> {
    const { sheetId, startRow, startColumn, endRow, endColumn } = target;
    if (direction === "precedents") {
      const node = await engine.getCellDependencyJson(unitId, sheetId, startRow, startColumn);
      return (node?.rangeList ?? []).flatMap(({ unitId: owner, sheetId: id, range }) => owner === unitId && sheets.has(id)
        ? [{ sheetId: id, startRow: range.startRow, endRow: range.endRow, startColumn: range.startColumn, endColumn: range.endColumn }]
        : []);
    }
    const nodes = await engine.getRangeDependents([{ unitId, sheetId, range: { startRow, startColumn, endRow, endColumn } }]);
    // Shared members can omit the node type in the native response. Match the actual cell formula registration.
    return nodes.flatMap(({ unitId: owner, subUnitId, treeId, row, column }) =>
      owner === unitId && sheets.has(subUnitId) && dependencies.getFormulaDependency(owner, subUnitId, row, column) === treeId
        ? [{ sheetId: subUnitId, startRow: row, endRow: row, startColumn: column, endColumn: column }]
        : []);
  };
}
