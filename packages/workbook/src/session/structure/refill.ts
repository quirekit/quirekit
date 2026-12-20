import type { createWorkbookCommands } from "../../commands/registry";
import { sameWorkbookMergeRecipe, stageWorkbookMergeRecipes } from "../../data/assembly/merge/model";
import { sameWorkbookAutoFilter } from "../../data/filter/rules";
import { workbookDraggedExampleOptions } from "../../data/fill/examples";
import { workbookGeneratedFillCommands } from "../../data/fill/generated";
import { workbookFillRanges } from "../../data/fill/ranges";
import type { WorkbookFillChoice } from "../../data/fill/types";
import { sameWorkbookWorksheetSorts } from "../../data/sort/state";
import { sameWorkbookFormulaResults } from "../../formula/results/cache";
import { indexWorkbookFormulaSpills } from "../../formula/results/spill";
import { WorkbookError } from "../../model/error";
import type { WorkbookCellChange } from "../../model/types";
import { WorkbookMergeCalculationRequired } from "../draft/calculation";
import { createWorkbookDraftPlanner } from "../draft/planner";
import type { projectWorkbookDraft } from "../inspect";
import { createWorkbookOverlay } from "../overlay";
import type { WorkbookDraft, WorkbookDraftSource, WorkbookEdit } from "../types";

/** @param overlay - Patch against the current publication. @param changes - One side of a fill transition.
 * @param side - Values to restore or install. */
function putCells(overlay: ReturnType<typeof createWorkbookOverlay>, changes: readonly WorkbookCellChange[], side: "before" | "after"): void {
  for (const { address, format, hyperlink, [side]: input } of changes) {
    const cell = overlay.get(address);
    overlay.set({ address, input, format: format ? format[side] : cell.format, hyperlink: hyperlink ? hyperlink[side] : cell.hyperlink });
  }
}

/** @param previous - Already applied differences. @param desired - Proposed differences from the same origin.
 * @param equals - Equality for the setting. @returns Only the transition between the two current states. */
function changeSetting<Value>(previous: readonly { readonly sheetId: string; readonly before: Value; readonly after: Value }[] | undefined,
  desired: readonly { readonly sheetId: string; readonly before: Value; readonly after: Value }[] | undefined,
  equals: (a: Value, b: Value) => boolean) {
  if (!previous?.length) return desired;
  const old = new Map(previous.map(change => [change.sheetId, change]));
  const next = new Map(desired?.map(change => [change.sheetId, change]));
  const transition = [...new Set([...old.keys(), ...next.keys()])].flatMap(sheetId => {
    const applied = old.get(sheetId), replacement = next.get(sheetId);
    const before = applied ? applied.after : replacement!.before;
    const after = replacement ? replacement.after : applied!.before;
    return equals(before, after) ? [] : [{ sheetId, before, after }];
  });
  return transition.length ? transition : undefined;
}

/** @param commands - Native command registry. @param source - Current workbook before replacement.
 * @param previous - Exact prior fill measured from the original cells. @param choice - Replacement behavior.
 * @param project - Private calculator for a transition measured from the currently installed fill.
 * @returns The transition to publish and the original-to-result cell diff for history. */
export async function prepareWorkbookFillReplacement(commands: ReturnType<typeof createWorkbookCommands>, source: WorkbookDraftSource,
  previous: WorkbookDraft, choice: WorkbookFillChoice,
  project: (draft: WorkbookDraft) => ReturnType<typeof projectWorkbookDraft>) {
  const fill = previous.fill;
  if (!fill || !commands.usesExactScope("fillCells")) throw new WorkbookError("operation-conflict", "这次填充已失效，请重新拖动填充。");
  const overlay = createWorkbookOverlay(source);
  putCells(overlay, previous.changes, "before");
  const originalFilters = new Map(previous.filterChanges?.map(change => [change.sheetId, change.before]));
  const originalSorts = new Map(previous.sortChanges?.map(change => [change.sheetId, change.before]));
  const priorRecipes = previous.mergeRecipeChanges;
  const originalRecipes = priorRecipes ? stageWorkbookMergeRecipes(source.tableMergeRecipes(), priorRecipes.map(change => ({
    sheetId: change.sheetId, before: change.after, after: change.before
  })), source.worksheetList()) : source.tableMergeRecipes();
  const spills = previous.formulaResultsChange && indexWorkbookFormulaSpills(previous.formulaResultsChange.before?.flatMap(result => result.spill ? [result.spill] : []) ?? []);
  const bands = workbookFillRanges(fill.target, fill.options.direction, fill.options.sourceLength);
  if (fill.hasGaps && (choice.mode === "examples" || choice.mode === "generated")) {
    throw new WorkbookError("command-unavailable", "智能填充和 AI 填充需要连续可见的区域。");
  }
  if (choice.mode === "examples" && !commands.usesExactScope("fillFromExamples")) {
    throw new WorkbookError("command-unavailable", "当前工作簿没有提供原生智能填充规则。");
  }
  if (choice.mode === "generated" && !commands.usesNativeCellWrite()) {
    throw new WorkbookError("command-unavailable", "当前工作簿没有提供原生单元格写入。");
  }

  // Plan from the original sparse inputs so a mode can restore whichever part it does not write.
  const original: WorkbookDraftSource = {
    ...source, read: address => overlay.get(address).input, readFormat: address => overlay.get(address).format,
    readHyperlink: address => overlay.get(address).hyperlink, inputsInRange: overlay.inputsInRange,
    ...(spills && { formulaSpills: () => spills.entries, formulaSpillAt: spills.at }),
    autoFilter: sheet => originalFilters.has(sheet) ? originalFilters.get(sheet) ?? null : source.autoFilter(sheet),
    sorts: sheet => originalSorts.get(sheet) ?? source.sorts(sheet),
    tableMergeRecipes: () => originalRecipes,
    ...(choice.mode === "examples" && { patternFillBands: bands })
  };
  const calls: WorkbookEdit["commands"] = choice.mode === "examples" ? [{ name: "fillFromExamples", target: choice.reference,
    params: workbookDraggedExampleOptions(choice.reference, bands, choice.pattern) }]
    : choice.mode === "generated" ? workbookGeneratedFillCommands(bands.destination, choice.values,
      address => Boolean(original.read(address) || original.readHyperlink(address) || original.formulaSpillAt(address)))
      : [{ name: "fillCells", target: fill.target, params: { ...fill.options, mode: choice.mode } }];
  /** @param desired - Original-to-proposed fill. @returns A patch from the current revision. */
  function transition(desired: WorkbookDraft): WorkbookDraft {
    const next = createWorkbookOverlay(source);
    putCells(next, previous.changes, "before");
    putCells(next, desired.changes, "after");
    // Switching modes can also restore the previous merge extent, even when the new mode changes no data there.
    const restoredScopes = previous.tableAssemblyEffects?.flatMap(effect => [...effect.targets, ...effect.cleared ?? []]) ?? [];
    return { ...desired, changes: Object.freeze(next.changes()), validationInputs: desired.changes,
      writeRanges: [...desired.writeRanges ?? [bands.destination], ...restoredScopes],
      filterChanges: changeSetting(previous.filterChanges, desired.filterChanges, sameWorkbookAutoFilter),
      sortChanges: changeSetting(previous.sortChanges, desired.sortChanges, sameWorkbookWorksheetSorts),
      mergeRecipeChanges: changeSetting(previous.mergeRecipeChanges, desired.mergeRecipeChanges, sameWorkbookMergeRecipe) };
  }

  let planned: WorkbookDraft;
  try { planned = createWorkbookDraftPlanner(commands, original, false, original.pivotTables().length > 0).append(calls); }
  catch (error) {
    if (!(error instanceof WorkbookMergeCalculationRequired)) throw error;
    // Calculated source values must start at the original fill basis, not the current fill mode.
    let calculated = await project(transition({ changes: [], ranges: [], risk: "write" }));
    try {
      const planner = createWorkbookDraftPlanner(commands, { ...original,
        result: address => calculated.calculation.read(address),
        formulaSpillAt: address => calculated.formulaSpillAt(address)
      }, false, original.pivotTables().length > 0);
      planned = await planner.appendCalculated(calls, probes => calculated.calculation.testFilterFormulas(probes), async draft => {
        const next = await project(transition(draft));
        calculated.calculation.close();
        calculated = next;
      });
    } finally { calculated.calculation.close(); }
  }
  const desired: WorkbookDraft = planned.fill ? planned : { ...planned, fill, writeRanges: planned.writeRanges ?? [bands.destination] };
  return { draft: transition(desired), desired };
}

/** @param previous - Previous fill measured from the original cells. @param desired - Replacement authored from the original cells.
 * @param resolved - Published patch including calculated state. @returns A single reversible diff from the original drag. */
export function workbookFillUndo(previous: WorkbookDraft, desired: WorkbookDraft, resolved: WorkbookDraft): WorkbookDraft {
  const oldResults = previous.formulaResultsChange, nextResults = resolved.formulaResultsChange;
  const before = oldResults ? oldResults.before : nextResults?.before ?? null;
  const after = nextResults ? nextResults.after : oldResults?.after ?? null;
  const oldPending = previous.formulaPendingChange, nextPending = resolved.formulaPendingChange;
  const pendingBefore = oldPending ? oldPending.before : nextPending?.before ?? null;
  const pendingAfter = nextPending ? nextPending.after : oldPending?.after ?? null;
  return { ...desired,
    ...(!sameWorkbookFormulaResults(before ?? undefined, after ?? undefined) && { formulaResultsChange: { before, after } }),
    ...(pendingBefore !== pendingAfter && { formulaPendingChange: { before: pendingBefore, after: pendingAfter } }) };
}

/** @param draft - Fill measured from its original inputs. @returns Whether it still owns an undo action. */
export function workbookFillChanged(draft: WorkbookDraft): boolean {
  return Boolean(draft.changes.length || draft.filterChanges || draft.sortChanges || draft.mergeRecipeChanges || draft.formulaResultsChange || draft.formulaPendingChange);
}
