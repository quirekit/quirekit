import { workbookPivotCommands } from "../../data/pivot/commands";
import { WorkbookPredicateCalculationRequired } from "../../formula/predicate";
import type { WorkbookFormulaProbe } from "../../formula/types";
import type { createWorkbookCommands } from "../../commands/registry";
import { WorkbookError } from "../../model/error";
import type { WorkbookRange } from "../../model/types";
import { isWorkbookRelocationCommand, workbookDraftTargets } from "../ranges";
import type { WorkbookDraft, WorkbookDraftSource, WorkbookEdit } from "../types";
import { createWorkbookRangeDraftExecutor } from "./execute";
import { createWorkbookDraftModel } from "./model";
import { buildWorkbookDraftPatch } from "./patch";
import { createWorkbookDraftScope } from "./scope";
import { createWorkbookWholeDraftCommands } from "./commands/whole";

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

  /** @param calls - Next command group after the previous calculation checkpoint.
   * @returns Steps that pause only when a command needs predicate calculations. The final value is the entire reversible edit. */
  function* prepare(calls: WorkbookEdit["commands"]): Generator<readonly WorkbookFormulaProbe[], WorkbookDraft, readonly boolean[]> {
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
        if (pending) pending.complete(yield pending.probes);
      }
    }
    previous = ordered;
    return buildWorkbookDraftPatch(model, scope, Object.freeze(ranges), scopes);
  }

  return {
    /** @param calls - Next command group. @returns Its reversible patch if there are no new predicates to calculate. */
    append(calls: WorkbookEdit["commands"]): WorkbookDraft {
      const result = prepare(calls).next();
      if (!result.done) throw new WorkbookPredicateCalculationRequired();
      return result.value;
    },
    /** @param calls - Next command group. @param test - Solves predicates against the current checkpoint.
     * @returns Its reversible patch after deferred steps are completed. */
    async appendCalculated(calls: WorkbookEdit["commands"], test: (probes: readonly WorkbookFormulaProbe[]) => Promise<readonly boolean[]>): Promise<WorkbookDraft> {
      const ordered = prepare(calls);
      let step = ordered.next();
      while (!step.done) step = ordered.next(await test(step.value));
      return step.value;
    },
    /** Allows data commands to consume formula results at the newly installed draft checkpoint. */
    calculated(): void { flags.inputsChanged = false; }
  };
}
