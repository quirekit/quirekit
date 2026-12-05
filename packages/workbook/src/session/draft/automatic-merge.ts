import { planWorkbookTableAssembly } from "../../data/assembly/plan";
import { WorkbookError } from "../../model/error";
import { formatWorkbookRange } from "../../model/range";
import { applyWorkbookTableAssembly } from "../structure/assembly/apply";
import { createWorkbookDraftTableReader } from "../structure/assembly/reader";
import type { WorkbookDraft } from "../types";
import {
  automaticMergeCellKey, automaticMergeContains, automaticMergeFormulaInputs, automaticMergeInvalidation, sameAutomaticMergeResult
} from "./automatic-merge-inputs";
import type { WorkbookDraftModel, WorkbookDraftScope } from "./types";

const maximumMergeCalculationCheckpoints = 8;

/**
 * Completes automatic results on the same overlay as the triggering commands.
 * @param model - Private transaction, including its mutable calculated values port.
 * @param scope - Current visibility and layout.
 * @param previous - Last completed command group in this transaction.
 * @param initial - Current draft with the new explicit commands applied.
 * @param rebuild - Collects the authorized patch after derived writes.
 * @returns Checkpoints requested before reading formulas, then the complete reversible draft.
 */
export function* refreshAutomaticWorkbookMerges(
  model: WorkbookDraftModel, scope: WorkbookDraftScope, previous: WorkbookDraft | undefined,
  initial: WorkbookDraft, rebuild: () => WorkbookDraft
): Generator<WorkbookDraft, WorkbookDraft> {
  const { mergeRecipes, source, overlay, layout, flags, positionEdits, extraScopes, worksheetChanges, tableAssemblyEffects } = model;
  const explicitOutputs = new Set(initial.tableAssemblyEffects?.slice(previous?.tableAssemblyEffects?.length ?? 0)
    .filter(effect => effect.kind === "mergeTables" || effect.kind === "remergeTables").flatMap(effect => effect.targets.map(target => target.sheetId)));
  const recipes = mergeRecipes.list().filter(recipe => recipe.options.autoRefresh && !explicitOutputs.has(recipe.output.sheetId));
  if (!recipes.length) return initial;

  const authored = automaticMergeInvalidation(previous, initial);
  const protectedCells = new Set(authored.cells.map(change => automaticMergeCellKey(change.address)));
  const pending = new Set(recipes.filter(authored.affects).map(recipe => recipe.output.sheetId));
  const refreshed = new Map<string, number>();
  let draft = initial, checkpoints = 0, rounds = 0;
  const settings = draft.calculationSettingsChange?.after;
  let invalidateCalculation = flags.inputsChanged || !!draft.recalculation
    || !!settings && settings.mode !== "manual" && settings !== previous?.calculationSettingsChange?.after
    || !!draft.definedNameChanges?.length || !!draft.externalLinkChanges?.length;

  /** @returns Reads of the overlay and its currently installed calculation. */
  const tableReader = () => createWorkbookDraftTableReader(overlay, source, layout, scope.filteredRows, scope.hiddenByLayout,
    model.merges.overlapping, flags.inputsChanged, false, mergeRecipes.get);

  while (pending.size || invalidateCalculation) {
    let reader = tableReader();
    if (invalidateCalculation) {
      invalidateCalculation = false;
      const formulas = recipes.flatMap(recipe => automaticMergeFormulaInputs(recipe, reader, model).map(address => ({
        resultSheet: recipe.output.sheetId, address, before: source.result(address)
      })));
      if (formulas.length) {
        if (++checkpoints > maximumMergeCalculationCheckpoints) {
          throw new WorkbookError("resource-limit", "The automatic merge could not settle its calculated sources. Review circular or volatile formulas, or disable automatic refresh for the affected result.");
        }
        // A source formula can depend on a cell outside the selected ranges. Compare settled values at each checkpoint.
        yield draft;
        flags.inputsChanged = false;
        reader = tableReader();
        for (const { resultSheet, address, before } of formulas) {
          if (!sameAutomaticMergeResult(before, source.result(address))) pending.add(resultSheet);
        }
      }
    }
    if (!pending.size) break;
    if (++rounds > recipes.length + maximumMergeCalculationCheckpoints) {
      throw new WorkbookError("resource-limit", "Automatic merges did not settle. Check for a circular source or disable automatic refresh for the affected result.");
    }

    // Refresh upstream results first when another pending merge uses those results as sources.
    const ready = recipes.filter(recipe => pending.has(recipe.output.sheetId)
      && !recipe.options.sources.some(input => pending.has(input.sheetId)));
    if (!ready.length) throw new WorkbookError("invalid-input", "Automatic merges cannot use one another as a circular source.");
    for (const { output: { sheetId } } of ready) {
      pending.delete(sheetId);
      const { output } = mergeRecipes.get(sheetId)!;
      const action = { kind: "remergeTables", options: { overwrite: true } } as const;
      const plan = planWorkbookTableAssembly(output, action, reader);
      const update = applyWorkbookTableAssembly(overlay, source, output, action, plan, reader, positionEdits, extraScopes, worksheetChanges, writes => {
        for (const { address } of writes) {
          const before = overlay.get(address);
          if (protectedCells.has(automaticMergeCellKey(address)) || !automaticMergeContains(output, address)
            && (before.input || before.hyperlink || before.format || source.formulaSpillAt(address))) {
            throw new WorkbookError("invalid-input", `The automatic merge on ${overlay.sheetName(sheetId)} would replace other cells at ${formatWorkbookRange({
              sheetId, startRow: address.row, endRow: address.row, startColumn: address.column, endColumn: address.column
            })}. Move those cells or disable automatic refresh for that result.`);
          }
        }
      });
      if (update.recipe) mergeRecipes.set(update.recipe);
      if (update.effect) {
        flags.risk = "policy";
        const index = refreshed.get(sheetId) ?? tableAssemblyEffects.length;
        tableAssemblyEffects[index] = update.effect;
        refreshed.set(sheetId, index);
      }
      flags.inputsChanged ||= update.inputsChanged;
      invalidateCalculation ||= update.inputsChanged;
    }

    const next = rebuild();
    const changed = automaticMergeInvalidation(draft, next);
    draft = next;
    for (const recipe of recipes) if (changed.affects(recipe)) pending.add(recipe.output.sheetId);
  }
  return draft;
}
