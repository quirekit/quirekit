import type { createWorkbookCommands } from "../../commands/registry";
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
import { prepareWorkbookDraft } from "../draft/planner";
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

/** @param previous - Already applied difference on this fill's worksheet. @param desired - Proposed difference from the same origin.
 * @param equals - Equality for that worksheet setting. @returns Only the transition between the two current settings. */
function changeSetting<Value>(previous: readonly { readonly sheetId: string; readonly before: Value; readonly after: Value }[] | undefined,
  desired: readonly { readonly sheetId: string; readonly before: Value; readonly after: Value }[] | undefined,
  equals: (a: Value, b: Value) => boolean) {
  const old = previous?.[0], next = desired?.[0];
  if (!old) return desired;
  const after = next ? next.after : old.before;
  return equals(old.after, after) ? undefined : [{ sheetId: old.sheetId, before: old.after, after }];
}

/** @param commands - Native command registry. @param source - Current workbook before replacement.
 * @param previous - Exact prior fill measured from the original cells. @param choice - Replacement behavior.
 * @returns The transition to publish and the original-to-result cell diff for history. */
export function prepareWorkbookFillReplacement(commands: ReturnType<typeof createWorkbookCommands>, source: WorkbookDraftSource,
  previous: WorkbookDraft, choice: WorkbookFillChoice) {
  const fill = previous.fill;
  if (!fill || !commands.usesExactScope("fillCells")) throw new WorkbookError("operation-conflict", "这次填充已失效，请重新拖动填充。");
  const overlay = createWorkbookOverlay(source);
  putCells(overlay, previous.changes, "before");
  const filter = previous.filterChanges?.[0];
  const sort = previous.sortChanges?.[0];
  const spills = previous.formulaResultsChange && indexWorkbookFormulaSpills(previous.formulaResultsChange.before?.flatMap(result => result.spill ? [result.spill] : []) ?? []);
  const bands = workbookFillRanges(fill.target, fill.options.direction, fill.options.sourceLength);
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
    autoFilter: sheet => filter?.sheetId === sheet ? filter.before : source.autoFilter(sheet),
    sorts: sheet => sort?.sheetId === sheet ? sort.before : source.sorts(sheet),
    ...(choice.mode === "examples" && { patternFillBands: bands })
  };
  const calls: WorkbookEdit["commands"] = choice.mode === "examples" ? [{ name: "fillFromExamples", target: choice.reference,
    params: workbookDraggedExampleOptions(choice.reference, bands, choice.pattern) }]
    : choice.mode === "generated" ? workbookGeneratedFillCommands(bands.destination, choice.values,
      address => Boolean(original.read(address) || original.readHyperlink(address) || original.formulaSpillAt(address)))
      : [{ name: "fillCells", target: fill.target, params: { ...fill.options, mode: choice.mode } }];
  const planned = prepareWorkbookDraft(commands, calls, original);
  const desired: WorkbookDraft = planned.fill ? planned : { ...planned, fill, writeRanges: [bands.destination] };
  putCells(overlay, desired.changes, "after");
  const draft: WorkbookDraft = { ...desired, changes: Object.freeze(overlay.changes()), validationInputs: desired.changes,
    filterChanges: changeSetting(previous.filterChanges, desired.filterChanges, sameWorkbookAutoFilter),
    sortChanges: changeSetting(previous.sortChanges, desired.sortChanges, sameWorkbookWorksheetSorts) };
  return { draft, desired };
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
  return Boolean(draft.changes.length || draft.filterChanges || draft.sortChanges || draft.formulaResultsChange || draft.formulaPendingChange);
}
