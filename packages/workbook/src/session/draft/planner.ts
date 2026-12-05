import { workbookPivotCommands } from "../../data/pivot/commands";
import { WorkbookPredicateCalculationRequired } from "../../formula/predicate";
import type { WorkbookFormulaProbe } from "../../formula/types";
import type { createWorkbookCommands } from "../../commands/registry";
import { WorkbookError } from "../../model/error";
import type { WorkbookRange } from "../../model/types";
import { isWorkbookRelocationCommand, workbookDraftTargets } from "../ranges";
import type { WorkbookDraft, WorkbookDraftSource, WorkbookEdit } from "../types";
import { refreshAutomaticWorkbookMerges } from "./automatic-merge";
import { finishesAutomaticMergeStep, WorkbookMergeCalculationRequired } from "./calculation";
import { createWorkbookRangeDraftExecutor } from "./execute";
import { createWorkbookDraftModel } from "./model";
import { buildWorkbookDraftPatch } from "./patch";
import { createWorkbookDraftScope } from "./scope";
import { createWorkbookWholeDraftCommands } from "./commands/whole";
import type { WorkbookDraftCheckpoint } from "./types";

/**
 * Executes a batch against a detached sparse overlay, in the order of its declared commands.
 * @param commands - Validating command registry.
 * @param calls - Batch in execution order.
 * @param source - Canonical reads, formula and authorization ports.
 * @returns The resulting reversible patch.
 */
export function prepareWorkbookDraft(
  commands: ReturnType<typeof createWorkbookCommands>,
  calls: WorkbookEdit["commands"],
  source: WorkbookDraftSource
): WorkbookDraft {
  if (calls.slice(0, -1).some(call => finishesAutomaticMergeStep(call, source))) throw new WorkbookMergeCalculationRequired();
  return createWorkbookDraftPlanner(commands, source,
    calls.some(({ name }) => isWorkbookRelocationCommand(name)),
    source.pivotTables().length > 0 || calls.some(({ name }) => Object.hasOwn(workbookPivotCommands, name))
  ).append(calls);
}

/**
 * Keeps the reversible overlay anchored to one revision across calculation checkpoints.
 * @param commands - Validating command registry.
 * @param source - Committed inputs and the latest checkpoint's calculation port.
 * @param trackMoves - Whether later edits may relocate previously authored inputs.
 * @param managesPivots - Whether the edit needs to guard cells in staged pivot outputs.
 * @returns Planner whose result port can advance without changing the original inputs.
 */
export function createWorkbookDraftPlanner(
  commands: ReturnType<typeof createWorkbookCommands>, source: WorkbookDraftSource, trackMoves: boolean, managesPivots: boolean
) {
  const model = createWorkbookDraftModel(source, trackMoves, managesPivots);
  const { flags, calculation } = model;
  const scope = createWorkbookDraftScope(model);
  const whole = createWorkbookWholeDraftCommands(commands, model);
  const execute = createWorkbookRangeDraftExecutor(commands, model, scope, whole.context);
  let previous: WorkbookEdit["commands"] = [];
  let previousDraft: WorkbookDraft | undefined;

  /** @param calls - Next command group after the previous calculation checkpoint.
   * @returns Calculation checkpoints followed by the entire reversible edit. */
  function* prepare(calls: WorkbookEdit["commands"]): Generator<WorkbookDraftCheckpoint, WorkbookDraft, readonly boolean[]> {
    if (!calls.length) workbookDraftTargets(calls, commands.targetScope);
    const ordered = [...previous, ...calls];
    flags.singleCommand = ordered.length === 1;
    if (!flags.singleCommand && (calculation.recalculation || ordered.some(({ name }) => name === "recalculate"))) {
      throw new WorkbookError("invalid-input", "Run an explicit recalculation as its own workbook command.");
    }
    const targets = workbookDraftTargets(ordered, commands.targetScope);
    const ranges: WorkbookRange[] = [];
    const scopes: WorkbookRange[] = [];
    targets.forEach((target, index) => {
      const name = ordered[index]!.name;
      if (target === "workbook" || commands.targetScope(name) === "workbook") return;
      ranges.push(target);
      if (!commands.usesExactScope(name)) scopes.push(target);
    });
    source.authorize(scopes);
    // Native commands read the same overlay. Formula criteria use its last calculated state.
    for (const [index, call] of calls.entries()) {
      const target = targets[previous.length + index]!;
      if (target === "workbook" || commands.targetScope(call.name) === "workbook") whole.execute(call, target);
      else {
        const pending = execute(call, target);
        if (pending) pending.complete(yield { kind: "predicates", probes: pending.probes });
      }
    }
    previous = ordered;
    const targetsForReview = Object.freeze(ranges);
    /** @returns The current overlay against the committed workbook. */
    const build = () => buildWorkbookDraftPatch(model, scope, targetsForReview, scopes);
    const updates = refreshAutomaticWorkbookMerges(model, scope, previousDraft, build(), build);
    let result = updates.next();
    while (!result.done) {
      yield { kind: "merge", draft: result.value };
      flags.inputsChanged = false;
      result = updates.next();
    }
    return previousDraft = result.value;
  }

  return {
    /** @param calls - Next command group. @returns Its reversible patch if there are no new predicates to calculate. */
    append(calls: WorkbookEdit["commands"]): WorkbookDraft {
      const result = prepare(calls).next();
      if (!result.done) {
        if (result.value.kind === "merge") throw new WorkbookMergeCalculationRequired();
        throw new WorkbookPredicateCalculationRequired();
      }
      return result.value;
    },
    /** @param calls - Next command group. @param test - Solves predicates against the current checkpoint.
     * @param project - Installs a new calculation before completing a source edit.
     * @returns Its reversible patch after deferred steps are completed. */
    async appendCalculated(calls: WorkbookEdit["commands"], test: (probes: readonly WorkbookFormulaProbe[]) => Promise<readonly boolean[]>,
      project: (draft: WorkbookDraft) => Promise<void>): Promise<WorkbookDraft> {
      const ordered = prepare(calls);
      let step = ordered.next();
      while (!step.done) {
        if (step.value.kind === "predicates") step = ordered.next(await test(step.value.probes));
        else {
          await project(step.value.draft);
          step = ordered.next([]);
        }
      }
      return step.value;
    },
    /** Allows data commands to consume formula results at the newly installed draft checkpoint. */
    calculated(): void { flags.inputsChanged = false; }
  };
}
