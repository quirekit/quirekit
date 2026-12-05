import type { createWorkbookCommands } from "../../commands/registry";
import { WorkbookError } from "../../model/error";
import type { WorkbookDraftSource, WorkbookEdit } from "../types";

/** Automatic merge results need a calculator containing the private edit. */
export class WorkbookMergeCalculationRequired extends WorkbookError {
  /** Signals that the synchronous planner needs a calculated draft checkpoint. */
  constructor() { super("calculation-unavailable", "Use prepareWorkbookEdit to calculate automatic merge results before committing."); }
}

/** @param call - Authored command at a checkpoint boundary. @param source - Saved merge configurations.
 * @returns Whether the next command must see this generated result as its own prior step. */
export function finishesAutomaticMergeStep(call: WorkbookEdit["commands"][number], source: WorkbookDraftSource): boolean {
  if (call.name === "mergeTables") {
    return !!call.params && typeof call.params === "object" && "autoRefresh" in call.params && call.params.autoRefresh === true;
  }
  const target = call.target;
  return call.name === "remergeTables" && !!target && target !== "workbook" && source.tableMergeRecipes()
    .some(recipe => recipe.options.autoRefresh && recipe.output.sheetId === target.sheetId);
}

/** @param calls - Commands in execution order. @param registry - Knowledge of calculated reads.
 * @param source - Saved result settings. @returns Command groups that can share a calculation. */
export function workbookDraftCalculationGroups(calls: WorkbookEdit["commands"], registry: ReturnType<typeof createWorkbookCommands>,
  source: WorkbookDraftSource): readonly WorkbookEdit["commands"][] {
  const groups: WorkbookEdit["commands"][] = [];
  let first = 0;
  for (let index = 1; index < calls.length; index++) if (registry.readsCalculatedValues(calls[index]!.name)
    || finishesAutomaticMergeStep(calls[index - 1]!, source)) {
    groups.push(calls.slice(first, index));
    first = index;
  }
  groups.push(first ? calls.slice(first) : calls);
  return groups;
}
