import { ICommandService, type Injector, type IWorkbookCalculationSettings } from "@univerjs/core";
import {
  FormulaDataModel, IActiveDirtyManagerService, ICalculateFormulaService, OtherFormulaMarkDirty,
  type IDirtyUnitOtherFormulaMap, type IFormulaData
} from "@univerjs/engine-formula";
import type { WorkbookAddress } from "@quirekit/workbook";
import { firstValueFrom, Observable, timeout } from "rxjs";

/**
 * Executes only the indicated authored formulas and derived formatting rules.
 * @param injector - Headless workbook services with every sheet populated.
 * @param unitId - Native workbook identity.
 * @param settings - Current iterative calculation settings.
 * @param selection - Worksheet or authored positions to execute. Null selects every worksheet. Omit for formatting only.
 * @param dirtyUnitOtherFormulaMap - Registered formatting formulas to evaluate.
 * @param exclude - Positions supplied by an external producer and available as constant inputs.
 */
export async function executeUniverFormulaSubset(injector: Injector, unitId: string,
  settings: IWorkbookCalculationSettings | undefined, selection?: string | readonly WorkbookAddress[] | null,
  dirtyUnitOtherFormulaMap: IDirtyUnitOtherFormulaMap = {}, exclude?: (sheetId: string, row: number, column: number) => boolean): Promise<void> {
  const model = injector.get(FormulaDataModel);
  // Limit scheduling through the formula dataset. References still resolve against the workbook's full cell data.
  const formulaData = selectUniverFormulaData(model, unitId, selection, exclude);
  await injector.get(ICalculateFormulaService).execute({
    formulaData, arrayFormulaCellData: model.getArrayFormulaCellData(), arrayFormulaRange: model.getArrayFormulaRange(),
    forceCalculate: true, dirtyRanges: [], dirtyNameMap: {}, dirtyDefinedNameMap: {}, dirtyUnitFeatureMap: {}, dirtyUnitOtherFormulaMap,
    rowData: model.getHiddenRowsFiltered(), ...(settings && { calculationSettings: { [unitId]: settings } })
  });
}

/** @param model - All restored native formulas. @param unitId - Native workbook ID.
 * @param selection - Whole workbook, worksheet or changed formula positions. @param exclude - Precomputed input positions.
 * @returns Inputs to the isolated solver. */
function selectUniverFormulaData(model: FormulaDataModel, unitId: string, selection: string | readonly WorkbookAddress[] | null | undefined,
  exclude: ((sheetId: string, row: number, column: number) => boolean) | undefined): IFormulaData {
  if (selection === undefined) return {};
  const data: NonNullable<IFormulaData[string]> = model.getFormulaData()[unitId] ?? {};
  if (selection === null || typeof selection === "string") {
    const scope = selection === null ? data : { [selection]: data[selection] ?? {} };
    if (!exclude) return { [unitId]: scope };
    const selected: NonNullable<IFormulaData[string]> = {};
    for (const [sheetId, sheet] of Object.entries(scope)) {
      if (!sheet) continue;
      for (const rowKey in sheet) {
        const row = Number(rowKey);
        const formulas = sheet[row];
        if (!formulas) continue;
        for (const columnKey in formulas) {
          const column = Number(columnKey);
          const input = formulas[column];
          if (input && !exclude(sheetId, row, column)) ((selected[sheetId] ??= {})[row] ??= {})[column] = input;
        }
      }
    }
    return { [unitId]: selected };
  }
  const selected: NonNullable<IFormulaData[string]> = {};
  for (const { sheetId, row, column } of selection) {
    const input = data[sheetId]?.[row]?.[column];
    if (input && !exclude?.(sheetId, row, column)) ((selected[sheetId] ??= {})[row] ??= {})[column] = input;
  }
  return { [unitId]: selected };
}

/**
 * Waits for the native registration before another calculation consumes it.
 * @param injector - Headless calculation services. @param unitId - Native workbook identity.
 * @param register - Synchronous change to the condition registrations.
 * @returns Newly registered formulas that still need a solve against the candidate.
 */
export async function syncUniverConditionalRegistrations(injector: Injector, unitId: string,
  register: () => IDirtyUnitOtherFormulaMap | undefined): Promise<IDirtyUnitOtherFormulaMap | undefined> {
  const activeDirty = injector.get(IActiveDirtyManagerService);
  const mark = OtherFormulaMarkDirty.id;
  const automatic = activeDirty.get(mark);
  // Registration queues ordinary formula work. The workbook controls when policy permits that calculation.
  activeDirty.remove(mark);
  try {
    const dirty = register();
    if (dirty) await waitForUniverConditionalRegistrations(injector.get(ICommandService), unitId, dirty);
    return dirty;
  } finally {
    if (automatic) activeDirty.register(mark, automatic);
  }
}

/**
 * @param commands - Notifications emitted after native formula registration.
 * @param unitId - Projected workbook identity.
 * @param dirty - Exact set of formatting rules registered during initialization.
 * @returns Completion once the native engine can see each rule.
 */
function waitForUniverConditionalRegistrations(commands: ICommandService, unitId: string, dirty: IDirtyUnitOtherFormulaMap): Promise<void> {
  const pending = new Set(Object.values(dirty[unitId] ?? {}).flatMap(rules => Object.keys(rules ?? {})));
  return firstValueFrom(new Observable<void>(subscriber => {
    const listener = commands.onCommandExecuted(({ id, params }) => {
      if (id !== OtherFormulaMarkDirty.id) return;
      const completed = (params as IDirtyUnitOtherFormulaMap | undefined)?.[unitId] ?? {};
      for (const rules of Object.values(completed)) {
        for (const ruleId of Object.keys(rules ?? {})) pending.delete(ruleId);
      }
      if (pending.size === 0) subscriber.next();
    });
    return () => listener.dispose();
  }).pipe(timeout(15_000)));
}
