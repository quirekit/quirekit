import { ICommandService, LocaleType, Univer, type ICellData, type IObjectMatrixPrimitiveType } from "@univerjs/core";
import {
  FormulaCalculationSessionService, FormulaCalculationTriggerService, FormulaDataModel, ICalculateFormulaService, IDependencyManagerService, IFunctionService, LexerTreeBuilder,
  SetTriggerFormulaCalculationStartMutation, UniverFormulaEnginePlugin, type IDirtyUnitOtherFormulaMap
} from "@univerjs/engine-formula";
import { SetRangeValuesMutation, UniverSheetsPlugin, type ISetRangeValuesMutationParams } from "@univerjs/sheets";
import { CalculationMode, UniverSheetsFormulaPlugin } from "@univerjs/sheets-formula";
import formulaSheetLocale from "@univerjs/sheets-formula/locale/en-US";
import { captureWorkbookFormulaResults, formatWorkbookSpillReferences, indexWorkbookFormulaResults, indexWorkbookFormulaSpills, workbookSpillOffset,
  type WorkbookAddress, type WorkbookAppearance, type WorkbookCalculation, type WorkbookCalculationFactory, type WorkbookCalculationSource,
  type WorkbookSnapshot } from "@quirekit/workbook";
import { fromUniverResult, toUniverCell } from "./cells";
import { createUniverFormulaCatalog } from "./formula/catalog";
import { bindUniverConditionalPreviews } from "./formula/conditional/registry";
import { createUniverExternalFormulaResults } from "./formula/external-results";
import { mountUniverExternalLinks } from "./formula/external-links";
import { createUniverDefinedNames } from "./formula/names";
import { createUniverFormulaProbes } from "./formula/probes";
import { formatGridCellResult } from "./number-format";
import { toUniverResultData } from "./formula/result-cache";
import { executeUniverFormulaSubset, syncUniverConditionalRegistrations } from "./formula/scoped";
import { UniverSharedFormulaPlugin } from "./formula/shared-dependencies";
import { readUniverFormulaSpills, seedUniverFormulaSpills, trackUniverArraySources } from "./formula/spill";
import { registerUniverSpillReference } from "./formula/spill-reference";
import { rewriteUniverAxisMoveReferences, rewriteUniverAxisReferences, rewriteUniverCellShiftReferences } from "./references/axis";
import { createUniverFormulaTrace } from "./references/trace";
import { rewriteUniverWorksheetReferences } from "./references/worksheet";
import { rewriteUniverCellMoveReferences } from "./references/transfer";
import { createUniverCalculationUnit, univerCheckpointInputs } from "./formula/model/unit";
import { UniverWorkbookFormulaRowsPlugin } from "./formula/model/rows";
import { roundUniverDisplayedNumber } from "./formula/precision/format";
import { UniverDisplayPrecisionPlugin } from "./formula/precision/runtime";
import { applyUniverInputPrecision, createUniverDisplayPrecision } from "./formula/precision/source";

/**
 * Opens a dedicated headless Univer calculation projection. The workbook session owns writes and undo.
 * @param snapshot - Authored workbook checkpoint.
 * @param appearance - Retained manually hidden rows at the same revision.
 * @returns Independent projection with no mounted editor.
 */
export const openUniverWorkbookCalculation: WorkbookCalculationFactory = Object.assign(
  (snapshot: WorkbookSnapshot, appearance?: WorkbookAppearance) => openUniverCalculationProjection(univerCheckpointInputs(snapshot), appearance),
  { openFromInputs: openUniverCalculationProjection }
);

/** @param snapshot - Authored formulas and any retained values. @param appearance - Effective worksheet layout.
 * @param recalculation - Optional isolated calculation scope. @returns The native calculator owning this projection. */
async function openUniverCalculationProjection(snapshot: WorkbookCalculationSource, appearance: WorkbookAppearance | undefined,
  recalculation?: { readonly selection?: string | readonly WorkbookAddress[] | undefined }): Promise<WorkbookCalculation> {
  // Running edits use the installed models and settings after the initial cell snapshot goes out of scope.
  const { calculationSettings, dateSystem = "1900" } = snapshot;
  const selection = recalculation?.selection;
  const manual = !recalculation && calculationSettings?.mode === "manual";
  const shareFilledFormulas = !recalculation && !manual && !calculationSettings?.iterativeCalculation;
  const precision = calculationSettings?.precisionAsDisplayed ? createUniverDisplayPrecision(snapshot, appearance) : undefined;
  const univer = new Univer({ locale: LocaleType.EN_US, locales: { [LocaleType.EN_US]: formulaSheetLocale } });
  try {
    univer.registerPlugin(UniverFormulaEnginePlugin);
    if (precision) univer.registerPlugin(UniverDisplayPrecisionPlugin, { injector: univer.__getInjector(), unitId: snapshot.id, round: precision });
    univer.registerPlugin(UniverWorkbookFormulaRowsPlugin, univer.__getInjector());
    if (shareFilledFormulas) univer.registerPlugin(UniverSharedFormulaPlugin, univer.__getInjector());
    univer.registerPlugin(UniverSheetsPlugin);
    univer.registerPlugin(UniverSheetsFormulaPlugin, { initialFormulaComputing: CalculationMode.NO_CALCULATION });
    const names = createUniverDefinedNames(snapshot, appearance, mountUniverExternalLinks(univer, snapshot));
    const cached = (!recalculation || selection !== undefined) && snapshot.formulaResults
      ? indexWorkbookFormulaResults(snapshot.formulaResults) : undefined;
    const external = createUniverExternalFormulaResults();
    let retained = recalculation ? undefined : cached;
    const { workbook, injector } = createUniverCalculationUnit(univer, snapshot, appearance, names, external, cached, shareFilledFormulas, precision);
    const functions = injector.get(IFunctionService);
    registerUniverSpillReference(functions);
    const commands = injector.get(ICommandService);
    const formula = injector.get(FormulaCalculationSessionService);
    const lexer = injector.get(LexerTreeBuilder);
    const unitId = workbook.getUnitId();
    const formulaData = injector.get(FormulaDataModel);
    const arraySources = trackUniverArraySources(snapshot, names.arrayFormula);
    if (cached && snapshot.formulaResults) seedUniverFormulaSpills(formulaData, unitId, snapshot.formulaResults);
    /** @param address - Canonical formula location. @returns The native result installed at its source. */
    function readSource({ sheetId, row, column }: WorkbookAddress) {
      return fromUniverResult(workbook.getSheetBySheetId(sheetId)?.getCellRaw(row, column) ?? null);
    }

    /** Waits for the native automatic calculation to publish this revision.
     * @param forceCalculation - Whether to build or replace the complete calculated state.
     * @param rules - Conditional expressions that need evaluation alongside the cell inputs. */
    async function recalculate(forceCalculation: boolean, rules?: IDirtyUnitOtherFormulaMap): Promise<void> {
      if (!external.empty) {
        // Metadata and settled values remain in the worksheet. Only the execution set excludes external cells.
        await executeUniverFormulaSubset(injector, unitId, calculationSettings, null, rules, external.has);
        return;
      }
      const previousCalculation = formula.state.id;
      const started = commands.syncExecuteCommand(SetTriggerFormulaCalculationStartMutation.id, {
        forceCalculation, dirtyUnitOtherFormulaMap: rules
      }, { onlyLocal: true });
      if (!started) throw new Error("Univer declined the formula calculation request.");
      await formula.waitForLatestApplied(15_000);
      const state = formula.state;
      if (state.id <= previousCalculation || state.stopped || !state.resultApplied) {
        throw new Error("Univer did not apply the requested formula calculation.");
      }
    }

    if (selection !== undefined) await executeUniverFormulaSubset(injector, unitId, calculationSettings, selection,
      undefined, external.empty ? undefined : external.has);
    else if (!retained && !manual) await recalculate(true);
    // Evaluate sheet overlays after the calculated values for this revision are in place.
    const previews = recalculation ? undefined : bindUniverConditionalPreviews(injector, unitId, names.formula);
    if (previews) {
      const initialize = previews.initialize.bind(previews, snapshot.sheets, appearance);
      const dirty = await syncUniverConditionalRegistrations(injector, unitId, initialize);
      if (dirty) await executeUniverFormulaSubset(injector, unitId, calculationSettings, undefined, dirty);
    }
    /** @returns All active dynamic values at this completed calculation. */
    function arraysAtRevision() {
      return indexWorkbookFormulaSpills(arraySources.complete(readUniverFormulaSpills(formulaData, unitId, readSource)));
    }
    let arrays = arraysAtRevision();
    return {
      supportsIteration: true,
      supportsManualCalculation: true,
      roundDisplayedNumber: roundUniverDisplayedNumber,
      /** @param result - Cell value or error. @param pattern - Effective cell format. @returns Display text in the workbook calendar. */
      formatResult(result, pattern) { return formatGridCellResult(result, pattern, dateSystem); },
      /** @param source - Authoritative formulas and retained results. @param layout - Source visibility and dimensions.
       * @param sheetId - Optional worksheet scope. @returns One fully resolved set of results. */
      async recalculate(source, layout, sheetId) {
        const isolated = await openUniverCalculationProjection(univerCheckpointInputs(source), layout, { selection: sheetId });
        try {
          const previous = indexWorkbookFormulaResults(source.formulaResults ?? []);
          const calculated = isolated.spills?.() ?? [];
          const spills = sheetId === undefined ? calculated : [
            ...calculated.filter(spill => spill.range.sheetId === sheetId),
            ...(source.formulaResults ?? []).flatMap(entry => entry.sheetId !== sheetId && entry.spill ? [entry.spill] : [])
          ];
          return captureWorkbookFormulaResults(source, address => sheetId === undefined || address.sheetId === sheetId
            ? isolated.read(address) : previous(address)!, spills);
        } finally { isolated.close(); }
      },
      /** @param source - Final inputs and caches. @param layout - Effective row visibility.
       * @param addresses - Newly written formulas. @returns Values after solving only the new formulas. */
      async calculateEditedFormulas(source, layout, addresses) {
        const isolated = await openUniverCalculationProjection(univerCheckpointInputs(source), layout, { selection: addresses });
        try { return captureWorkbookFormulaResults(source, isolated.read, isolated.spills?.()); }
        finally { isolated.close(); }
      },
      formulaFunctions: createUniverFormulaCatalog(functions),
      testFormulas: createUniverFormulaProbes(injector, unitId, names.formula),
      traceFormula: createUniverFormulaTrace(injector.get(ICalculateFormulaService), injector.get(IDependencyManagerService),
        unitId, new Set(snapshot.sheets.map(sheet => sheet.id))),
      conditionalPreviewMatches(sheetId, ruleId) {
        return previews?.read(sheetId, ruleId);
      },
      conditionalThreshold(sheetId, ruleId, formula) {
        return previews?.threshold(sheetId, ruleId, formula);
      },
      /** @param changes - Sparse authored inputs. @param conditionalFormats - Formula conditions staged with them. */
      async apply(changes, conditionalFormats) {
        const added = previews && conditionalFormats?.length
          ? await syncUniverConditionalRegistrations(injector, unitId, () => previews.update(conditionalFormats))
          : undefined;
        if (!changes.length) {
          if (added) await executeUniverFormulaSubset(injector, unitId, calculationSettings, undefined, added);
          return;
        }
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
        /** Updates native inputs and formula registrations within one calculation policy. */
        function install(): void {
          for (const [subUnitId, cellValue] of sheets) {
            const applied = commands.syncExecuteCommand<ISetRangeValuesMutationParams>(SetRangeValuesMutation.id, { unitId, subUnitId, cellValue });
            if (!applied) throw new Error(`Univer declined the calculation update for ${subUnitId}.`);
          }
        }
        if (manual || hadExternal || !external.empty) injector.get(FormulaCalculationTriggerService).runWithoutTriggering(install);
        else install();
        if (manual) {
          const active = previews?.dirty();
          if (active) await executeUniverFormulaSubset(injector, unitId, calculationSettings, undefined, active);
        } else {
          // Rebuild after dropping retained results or changing the producer policy. Otherwise the native queue owns the dependency scope.
          const forceCalculation = hadExternal || retained !== undefined || calculationSettings?.iterativeCalculation === true;
          await recalculate(forceCalculation, external.empty ? added : previews?.dirty());
          retained = undefined;
          arraySources.update(changes);
          arrays = arraysAtRevision();
        }
        previews?.invalidate();
      },
      spills() { return arrays.entries; },
      read(address) {
        const producer = external.read(address.sheetId, address.row, address.column);
        if (producer) return producer;
        const spill = arrays.at(address);
        return (spill && spill.values[workbookSpillOffset(spill, address) - 1]) ?? retained?.(address) ?? readSource(address);
      },
      translate(input, rows, columns) {
        const projected = formatWorkbookSpillReferences(input, "function").formula;
        return formatWorkbookSpillReferences(lexer.moveFormulaRefOffset(projected, columns, rows), "postfix").formula;
      },
      rewriteAxisReferences(edit) { return rewriteUniverAxisReferences(lexer, edit); },
      rewriteAxisMoveReferences(edit) { return rewriteUniverAxisMoveReferences(lexer, edit); },
      rewriteCellShiftReferences(edit) { return rewriteUniverCellShiftReferences(lexer, edit); },
      rewriteCellMoveReferences(edit) { return rewriteUniverCellMoveReferences(lexer, edit); },
      rewriteWorksheetReferences(formula, change) { return rewriteUniverWorksheetReferences(lexer, formula, change); },
      close() { univer.dispose(); }
    };
  } catch (error) {
    univer.dispose();
    throw error;
  }
}
