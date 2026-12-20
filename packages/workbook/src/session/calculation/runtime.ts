import { WorkbookError } from "../../model/error";
import { captureWorkbookFormulaResults } from "../../formula/results/cache";
import type { WorkbookAddress, WorkbookCalculation, WorkbookCalculationFactory, WorkbookCalculationSource, WorkbookCellChange, WorkbookCellResult, WorkbookRange, WorkbookSnapshot } from "../../model/types";
import type { WorkbookAppearance } from "../../presentation/types";
import type { WorkbookConditionalFormatChange } from "../../presentation/conditional/types";
import type { WorkbookFormulaFunction, WorkbookFormulaHelpLocale, WorkbookFormulaProbe, WorkbookFormulaTraceDirection } from "../../formula/types";
import type { WorkbookCalculationPreparation, WorkbookCalculationPublication } from "./types";
import { publishCalculatedValues, replaceWorkbookProjection } from "./candidate";
import { createWorkbookReferenceRewriter } from "./references";

const noFormulaFunctions: readonly WorkbookFormulaFunction[] = Object.freeze([]);

/**
 * Keeps the calculation projection synchronized with committed inputs.
 * @param factory - Optional replaceable engine.
 * @param initial - Projection initialized from the opening revision, if a factory is installed.
 * @param checkpoint - Last published workbook, used for detached calculation and recovery.
 * @param appearance - Retained source visibility and layout at the current revision.
 * @param retained - Exact published result at this position when stored.
 * @returns A projection whose future values never leak into an older revision.
 */
export function createWorkbookCalculation(
  factory: WorkbookCalculationFactory | undefined, initial: WorkbookCalculation | undefined,
  checkpoint: () => WorkbookSnapshot, appearance: () => WorkbookAppearance | undefined,
  retained: (address: WorkbookAddress) => WorkbookCellResult | undefined
) {
  let projection = initial;
  let updating = false;
  let traceTail = Promise.resolve();

  /**
   * @param address - Formula cell in the canonical state.
   * @returns Formula result appropriate for the current revision.
   */
  function read(address: WorkbookAddress): WorkbookCellResult {
    const value = retained(address);
    if (value) return value;
    if (updating) return { status: "pending" };
    return projection?.read(address) ?? { status: "unavailable" };
  }

  /**
   * @param formula - Source syntax.
   * @param rows - Row offset.
   * @param columns - Column offset.
   * @returns Translated syntax.
   */
  function translate(formula: string, rows: number, columns: number): string {
    if (!projection) throw new WorkbookError("calculation-unavailable", "The formula engine is unavailable.");
    return rows === 0 && columns === 0 ? formula : projection.translate(formula, rows, columns);
  }

  /** @param next - Fully checked projection installed at the canonical publication boundary. */
  function install(next: WorkbookCalculation): void {
    const previous = projection;
    projection = next;
    try { previous?.close(); } catch { /* Disposal cannot roll back a published revision. */ }
  }

  /**
   * Stages the changes in the projection, then publishes canonical inputs in the same turn.
   * @param changes - Validated patch.
   * @param publish - Synchronous final checks and mutation of the authoritative inputs.
   * @param prepare - Optional verification against the candidate's calculated values.
   * @param conditionalFormats - Formula rule changes to stage alongside any edited cells.
   * @param restore - Supplies exact history only if a new solve diverged from the recorded outputs.
   * @returns The result recorded at publication.
   */
  async function apply<Result>(changes: readonly WorkbookCellChange[], publish: WorkbookCalculationPublication<Result>,
    prepare?: WorkbookCalculationPreparation, conditionalFormats?: readonly WorkbookConditionalFormatChange[],
    restore?: () => WorkbookSnapshot | undefined): Promise<Result> {
    if (!factory || !changes.length && !conditionalFormats?.length) return publishCalculatedValues(projection, publish, prepare);
    projection?.validateChanges?.(changes, conditionalFormats);
    updating = true;
    try {
      try {
        await traceTail;
        projection ??= await factory(checkpoint(), appearance());
        await projection.apply(changes, conditionalFormats);
      } catch (cause) {
        throw new WorkbookError("calculation-failed", "The calculation engine could not apply the edit. The saved revision is available for retry.", { cause });
      }
      const exact = restore?.();
      if (exact) return await replaceWorkbookProjection(factory, exact, appearance(), publish, prepare, install);
      return await publishCalculatedValues(projection, publish, prepare);
    } catch (error) {
      const failed = projection;
      projection = undefined;
      try { failed?.close(); } catch { /* A damaged solver must not prevent recovery of the confirmed revision. */ }
      try {
        projection = await factory(checkpoint(), appearance());
      } catch {
        // Inputs remain authoritative when the calculation adapter cannot reopen.
      }
      throw error;
    } finally {
      updating = false;
    }
  }

  return {
    read, translate, apply,
    /** @param address - Formula input. @returns Only the settled projection's comparison for this revision. */
    savedInputsMatch: (address: WorkbookAddress) => updating ? undefined : projection?.savedInputsMatch?.(address),
    /** @returns Stable result identity if the installed projection verifies complete equality. */
    resultIdentity: () => projection?.resultIdentity?.(),
    /** @param changes - Candidate inputs. @param rules - Candidate conditional styles.
     * @returns Whether the current projection needs an isolated replacement for this revision. */
    requiresRebuild(changes: readonly WorkbookCellChange[], rules?: readonly WorkbookConditionalFormatChange[]) {
      return projection?.requiresRebuild?.(changes, rules) ?? false;
    },
    /** @param result - Resolved value or error. @param pattern - Current cell format.
     * @returns Display text when the installed adapter provides a formatter. */
    formatResult: (result: WorkbookCellResult, pattern: string | undefined) => projection?.formatResult?.(result, pattern),
    /** @param value - Authored numeric input. @param pattern - Effective base number format. @returns Its precision in workbook units. */
    roundDisplayedNumber: (value: number, pattern: string | undefined) => projection?.roundDisplayedNumber?.(value, pattern) ?? value,
    /** @returns Whether this evaluator rounds native formula outputs and supports a full calculation. */
    supportsDisplayPrecision: () => projection?.roundDisplayedNumber !== undefined && projection.recalculate !== undefined,
    /** @returns Dynamic outputs of the current native projection after calculation. */
    spills: () => projection?.spills?.() ?? [],
    /** @returns Whether the installed projection accepts workbook iteration options. */
    supportsIteration: () => projection?.supportsIteration === true,
    /** @returns Whether this evaluator can calculate and retain results for a specified scope. */
    supportsRecalculation: () => projection?.recalculate !== undefined,
    /** @returns Whether this evaluator can defer and later explicitly calculate formulas. */
    supportsManualCalculation: () => projection?.supportsManualCalculation === true
      && projection.recalculate !== undefined && projection.calculateEditedFormulas !== undefined,
    /** @param snapshot - The authored inputs and results at the current revision.
     * @param sheetId - Worksheet to recalculate, or undefined for the whole workbook.
     * @param layout - Effective visibility of the snapshot being calculated.
     * @returns Complete results from an isolated calculation. */
    async recalculate(snapshot: WorkbookSnapshot, sheetId: string | undefined, layout = appearance()) {
      if (!projection?.recalculate) throw new WorkbookError("calculation-unavailable", "Explicit recalculation is unavailable.");
      try { return await projection.recalculate(snapshot, layout, sheetId); }
      catch (cause) {
        throw new WorkbookError("calculation-failed", "The workbook could not be recalculated. Its previous results are still available.", { cause });
      }
    },
    /** @param snapshot - Authored formulas and retained caches of the proposed revision.
     * @param addresses - Newly written formula locations. @param layout - Effective dimensions.
     * @returns The first values of these formulas together with the retained caches. */
    async calculateEditedFormulas(snapshot: WorkbookSnapshot, addresses: readonly WorkbookAddress[], layout = appearance()) {
      if (!projection?.calculateEditedFormulas) throw new WorkbookError("calculation-unavailable", "This engine cannot calculate new formulas in manual mode.");
      try { return await projection.calculateEditedFormulas(snapshot, layout, addresses); }
      catch (cause) {
        throw new WorkbookError("calculation-failed", "The new formulas could not be calculated. The previous workbook is still available.", { cause });
      }
    },
    /** @param probes - Advanced filter predicates in the list's coordinates.
     * @returns Logical matches against a frozen calculation, without using the live engine's scratch data. */
    async testFilterFormulas(probes: readonly WorkbookFormulaProbe[]): Promise<readonly boolean[]> {
      if (!factory || !projection?.testFormulas || updating) {
        throw new WorkbookError("calculation-unavailable", "当前工作簿无法试算高级筛选公式，请等计算完成后重试。");
      }
      const source = checkpoint();
      const snapshot = source.formulaResults ? source : {
        ...source, formulaResults: captureWorkbookFormulaResults(source, read, projection.spills?.())
      };
      // Retain the same cached cells, names and visibility. Only the predicate batch runs in this calculator.
      const isolated = await factory(snapshot, appearance());
      try {
        if (!isolated.testFormulas) throw new WorkbookError("calculation-unavailable", "当前计算引擎不支持高级筛选公式试算。");
        return await isolated.testFormulas(probes, true);
      } finally { isolated.close(); }
    },
    /** @param sheetId - Source worksheet. @param ruleId - Source rule. @returns Results from the published projection. */
    conditionalPreviewMatches(sheetId: string, ruleId: string) {
      return updating ? undefined : projection?.conditionalPreviewMatches?.(sheetId, ruleId);
    },
    /** @param sheetId - Source worksheet. @param ruleId - Owning rule. @param formula - Authored numeric expression.
     * @returns The scalar at the published revision, or null if it did not resolve to a number. */
    conditionalThreshold(sheetId: string, ruleId: string, formula: string) {
      return updating ? undefined : projection?.conditionalThreshold?.(sheetId, ruleId, formula);
    },
    /** @param locale - Display language. @returns The published projection's available function guidance. */
    formulaFunctions(locale: WorkbookFormulaHelpLocale): readonly WorkbookFormulaFunction[] {
      return projection?.formulaFunctions?.(locale) ?? noFormulaFunctions;
    },
    /** @param target - Formula cell or input region. @param direction - Direct dependency direction.
     * @returns Relationships from the same calculated projection throughout the read. */
    traceFormula(target: WorkbookRange, direction: WorkbookFormulaTraceDirection): Promise<readonly WorkbookRange[]> {
      const current = projection;
      const result = traceTail.then(async () => {
        if (!current?.traceFormula) throw new WorkbookError("calculation-unavailable", "Formula tracing is unavailable in this workbook.");
        if (projection !== current || updating) throw new WorkbookError("stale-revision", "The calculation changed. Start a new trace.");
        try {
          // Detached reads can run concurrently. Serialize access to the engine's shared dependency scratch state.
          return await current.traceFormula(target, direction);
        } catch (cause) {
          throw new WorkbookError("calculation-failed", "The calculation engine could not trace these formula relationships.", { cause });
        }
      });
      traceTail = result.then(() => {}, () => {});
      return result;
    },
    ...createWorkbookReferenceRewriter(() => projection),
    /** @param next - Authored snapshot or temporary input reader for an isolated projection.
     * @param publish - Last checks and synchronous publication. @param layout - Staged layout at the new revision.
     * @param prepare - Optional verification against the isolated projection's values.
     * @returns Result of publication. */
    async replace<Result>(next: WorkbookSnapshot | WorkbookCalculationSource, publish: WorkbookCalculationPublication<Result>, layout = appearance(),
      prepare?: WorkbookCalculationPreparation): Promise<Result> {
      if (!factory) return apply([], publish, prepare);
      return replaceWorkbookProjection(factory, next, layout, publish, prepare, install);
    },
    /** Disposes the projection after the write queue drains. */
    close(): void {
      projection?.close();
      projection = undefined;
    }
  };
}
