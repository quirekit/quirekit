import { ICommandService, type ICellData, type Injector, type IObjectMatrixPrimitiveType, type Workbook } from "@univerjs/core";
import { FormulaCalculationTriggerService } from "@univerjs/engine-formula";
import { SetRangeValuesMutation, type ISetRangeValuesMutationParams } from "@univerjs/sheets";
import type { WorkbookCellChange } from "@quirekit/workbook";
import { toUniverCell } from "../../cells";
import type { createUniverExternalFormulaResults } from "../external-results";
import type { createUniverDefinedNames } from "../names";
import { applyUniverInputPrecision, type createUniverDisplayPrecision } from "../precision/source";
import { toUniverResultData } from "../result-cache";

/** Installs a committed input delta in the isolated native matrix.
 * @param injector - Services of this calculation projection.
 * @param workbook - Current headless workbook before the batch.
 * @param changes - Changed inputs from the workbook session.
 * @param names - Resolver for formulas in the cell's worksheet scope.
 * @param external - Live registry of externally supplied results.
 * @param precision - Optional displayed precision resolver.
 * @param suppress - Whether this write needs no automatic calculation trigger.
 * @returns Whether external values were present before installation. */
export function writeUniverCalculationInputs(injector: Injector, workbook: Workbook, changes: readonly WorkbookCellChange[],
  names: ReturnType<typeof createUniverDefinedNames>, external: ReturnType<typeof createUniverExternalFormulaResults>,
  precision: ReturnType<typeof createUniverDisplayPrecision> | undefined, suppress: boolean): boolean {
  const commands = injector.get(ICommandService);
  const unitId = workbook.getUnitId();
  // A mutation per touched sheet carries all authored inputs without creating engine history.
  const sheets = new Map<string, IObjectMatrixPrimitiveType<ICellData | null>>();
  const hadExternal = !external.empty;
  for (const { address, after } of changes) {
    const { sheetId, row, column } = address;
    const cellData = sheets.get(sheetId) ?? {};
    const producer = external.set(address, after);
    const cell = producer ? { ...toUniverCell(after), ...toUniverResultData(producer) } : names.cell(address, after);
    // An authored replacement supplies its own formula and releases the native shared binding.
    if (cell) cell.si = null;
    (cellData[row] ??= {})[column] = cell && applyUniverInputPrecision(cell, address, precision);
    sheets.set(sheetId, cellData);
  }
  // An explicit null in the delta deletes a literal and must not read through to the old cell.
  external.reconcile((id, row, column) => {
    const next = sheets.get(id)?.[row]?.[column];
    return next === undefined ? workbook.getSheetBySheetId(id)?.getCellRaw(row, column) ?? null : next;
  }, ({ sheetId, row, column }, data) => {
    const matrix = sheets.get(sheetId) ?? {};
    (matrix[row] ??= {})[column] = data;
    sheets.set(sheetId, matrix);
  }, changes);
  /** Updates native inputs and formula registrations within one calculation policy. */
  function install(): void {
    for (const [subUnitId, cellValue] of sheets) {
      const applied = commands.syncExecuteCommand<ISetRangeValuesMutationParams>(SetRangeValuesMutation.id, { unitId, subUnitId, cellValue });
      if (!applied) throw new Error(`Univer declined the calculation update for ${subUnitId}.`);
    }
  }
  if (suppress || hadExternal || !external.empty) injector.get(FormulaCalculationTriggerService).runWithoutTriggering(install);
  else install();
  return hadExternal;
}
