import type { createWorkbookCommands } from "../commands/registry";
import { assertWorkbookCommentActor } from "../comments/model";
import type { WorkbookValidationError } from "../data/validation/evaluation/evaluate";
import { sameWorkbookSortState } from "../data/sort/state";
import { summarizeWorkbookFormulaSpills } from "../formula/results/cache";
import { WorkbookError } from "../model/error";
import { assertWorkbookStagedSpillWrites } from "./calculation/spill";
import { describeWorkbookDraft } from "./candidates";
import { createWorkbookDraftPlanner } from "./draft/planner";
import { readDraftConditionalMatches, readDraftConditionalThreshold } from "./calculation/colors";
import { createWorkbookDraftView, projectWorkbookDraft } from "./inspect";
import type { WorkbookJournalStagedEdit } from "./journal/types";
import type { openWorkbookPublication } from "./publication/runtime";
import { workbookDraftTargets } from "./ranges";
import { assertWorkbookCommitCaller, staleRevision } from "./request";
import type {
  WorkbookCandidate, WorkbookCommitOptions, WorkbookDraft, WorkbookDraftSource, WorkbookEdit,
  WorkbookSessionOptions, WorkbookStagedStep
} from "./types";

/** @param draft - Authorized calculated draft. @returns Summary shared by local and remote staging. */
function describeStage(draft: WorkbookDraft): WorkbookStagedStep {
  const formulaSpillChanges = summarizeWorkbookFormulaSpills(draft.formulaResultsChange);
  let sortChangeCount = draft.sortChanges?.length ?? 0;
  for (const { before, after } of draft.structuredTableChanges ?? []) {
    for (const scope of ["table", "filter"] as const) {
      if (!sameWorkbookSortState(before?.sorts?.[scope], after?.sorts?.[scope])) sortChangeCount++;
    }
  }
  return Object.freeze({ changedCells: draft.changes.length, positionChanges: draft.positionEdits?.length ?? 0,
    ...(draft.chartChanges?.length && { chartChangeCount: draft.chartChanges.length }),
    ...(draft.pictureChanges?.length && { pictureChangeCount: draft.pictureChanges.length }),
    ...(draft.shapeChanges?.length && { shapeChangeCount: draft.shapeChanges.length }),
    ...(sortChangeCount && { sortChangeCount }),
    ...(draft.recalculation && { recalculation: draft.recalculation }),
    ...(formulaSpillChanges && { formulaSpillChanges }),
    ...(draft.calculationSettingsChange && { calculationSettingsChange: draft.calculationSettingsChange }) });
}

/** @param workbook - Published version and source for isolated calculations.
 * @param options - Original workbook calculation and appearance settings.
 * @param source - Native draft reads and write policy of the source session.
 * @param commands - Its command registry.
 * @param register - Registers the final patch and ordered step boundaries in the candidate ledger.
 * @param limit - Maximum simultaneous private projections.
 * @returns Staged edit slots independent of the live writer. */
export function createWorkbookStaging(
  workbook: Awaited<ReturnType<typeof openWorkbookPublication>>,
  options: WorkbookSessionOptions,
  source: WorkbookDraftSource,
  commands: ReturnType<typeof createWorkbookCommands>,
  register: (request: WorkbookEdit, draft: WorkbookDraft, stepEnds: readonly number[]) => WorkbookCandidate, limit = 1
) {
  const active = new Map<string, () => void>();

  /** @param request - Identity and immutable revision for the staged edit.
   * @param caller - Live authority and lifetime of the requesting host task. @returns Private transaction. */
  function begin(request: Omit<WorkbookEdit, "commands">, caller: Pick<WorkbookCommitOptions, "signal" | "authorize"> = {}): WorkbookJournalStagedEdit {
    if (active.size >= limit) throw new WorkbookError("resource-limit", "Finish or discard an existing staged edit before starting another.");
    const { baseRevision, operationId } = request;
    const allCalls: WorkbookEdit["commands"][number][] = [];
    const stepEnds: number[] = [];
    let open = true, busy = false;
    let patch: WorkbookDraft | undefined;
    let projection: Awaited<ReturnType<typeof projectWorkbookDraft>> | undefined;
    let warning: WorkbookValidationError | undefined;

    /** @param draft - Patch whose scopes and authorship still need authorization. */
    function assertCurrent(draft = patch): void {
      assertWorkbookCommitCaller(caller);
      if (!open) throw new WorkbookError("closed", "The staged workbook edit is closed.");
      if (workbook.revision !== baseRevision) throw staleRevision();
      source.authorize(draft?.writeRanges ?? draft?.ranges ?? []);
      if (draft?.commentWriteBasis) assertWorkbookCommentActor(source.commentActor(), draft.commentWriteBasis);
    }

    /** Drops the temporary calculator before replacing its checkpoint. */
    function releaseProjection(): void {
      const previous = projection;
      projection = undefined;
      try { previous?.calculation.close(); } catch { /* Disposal does not affect the published workbook. */ }
    }

    /** Releases the slot once any in-flight calculation has settled. */
    function releaseSlot(): void {
      if (!open && !busy && active.get(operationId) === discard) active.delete(operationId);
    }

    /** Cancels all unsealed changes and closes any staged reads. */
    function discard(): void {
      open = false;
      caller.signal?.removeEventListener("abort", discard);
      releaseProjection();
      patch = undefined;
      warning = undefined;
      releaseSlot();
    }

    /** @returns The live patch and its corresponding calculation, if a step is ready. */
    function ready() {
      if (busy) throw new WorkbookError("resource-limit", "Wait for the current workbook step to finish calculating.");
      try { assertCurrent(); }
      catch (error) { discard(); throw error; }
      if (!patch || !projection) throw new WorkbookError("invalid-input", "Add a command before reading or preparing the staged edit.");
      return { patch, projection };
    }

    assertCurrent();
    // Keep authored data on the original revision. Calculated values and conditional formula matches advance together.
    const planner = createWorkbookDraftPlanner(commands, {
      ...source,
      result: address => projection?.calculation.read(address) ?? source.result(address),
      formulaSpillAt: address => projection ? projection.formulaSpillAt(address) : source.formulaSpillAt(address),
      conditionalMatches: (sheetId, rule) => projection
        ? readDraftConditionalMatches(projection, sheetId, rule) : source.conditionalMatches(sheetId, rule),
      conditionalThreshold: (sheetId, rule, formula) => projection
        ? readDraftConditionalThreshold(projection, sheetId, rule, formula) : source.conditionalThreshold(sheetId, rule, formula)
    }, true, true);
    active.set(operationId, discard);
    caller.signal?.addEventListener("abort", discard, { once: true });

    return Object.freeze<WorkbookJournalStagedEdit>({
      /** @param calls - Next native command group. @returns Calculated candidate size and moved positions. */
      async append(calls) {
        if (busy) throw new WorkbookError("resource-limit", "Wait for the current workbook step to finish calculating.");
        busy = true;
        try {
          assertCurrent();
          const copied = structuredClone(calls);
          const groups: WorkbookEdit["commands"][] = [];
          let first = 0;
          for (let index = 1; index < copied.length; index++) if (commands.readsCalculatedValues(copied[index]!.name)) {
            groups.push(copied.slice(first, index));
            first = index;
          }
          groups.push(first ? copied.slice(first) : copied);
          if (first) workbookDraftTargets([...allCalls, ...copied], commands.targetScope);

          // A command that consumes results sees prior writes and visibility through a calculated checkpoint.
          for (const group of groups) {
            const next = await planner.appendCalculated(group, async probes => {
              assertCurrent();
              const matches = await (projection ?? workbook).calculation.testFilterFormulas(probes);
              assertCurrent();
              return matches;
            });
            assertCurrent();
            if (patch && projection) assertWorkbookStagedSpillWrites(projection.formulaSpills(), patch, next);
            releaseProjection();
            warning = undefined;
            projection = await projectWorkbookDraft(workbook, options, source.authorize, source.commentActor,
              next, () => assertCurrent(next), { onValidationWarning: issue => { warning = issue; } });
            assertCurrent(next);
            patch = projection.projectedDraft;
            planner.calculated();
            allCalls.push(...group);
            stepEnds.push(allCalls.length);
          }
          return describeStage(patch!);
        } catch (error) {
          discard();
          throw error;
        } finally {
          busy = false;
          releaseSlot();
        }
      },
      /** @param read - Native queries for the current calculated step. @returns The synchronous query result. */
      inspect(read) {
        const { projection: current } = ready();
        /** Guards access to an earlier stage and rechecks the live workbook before disclosing data. */
        function assertView(): void {
          assertCurrent();
          if (projection !== current || busy) throw new WorkbookError("stale-revision", "Read the current staged workbook step.");
        }
        const view = createWorkbookDraftView(current, assertView, source.sortRestriction);
        const result = read(view);
        assertView();
        return result;
      },
      checkpoint() {
        const { patch, projection } = ready();
        return Object.freeze({
          entry: { version: 1 as const, workbookId: workbook.store.id, kind: "commit" as const,
            receipt: { ...projection.projectedReceipt, operationId }, draft: patch },
          candidate: describeWorkbookDraft({ operationId, baseRevision }, patch),
          step: describeStage(patch),
          ...(warning && { warning: { count: warning.count, issues: warning.issues } })
        });
      },
      /** @returns One candidate on the original revision and its validation warning. */
      prepare() {
        const { patch } = ready();
        try {
          const candidate = register({ operationId, baseRevision, commands: allCalls }, patch, stepEnds);
          return Object.freeze({ candidate, ...(warning && { validationWarning: warning }) });
        } finally { discard(); }
      },
      discard
    });
  }

  return {
    begin,
    /** @param id - Logical write identity. @returns Whether staging currently owns the identity. */
    owns: (id: string) => active.has(id),
    /** Releases any unsealed edit when the source session closes. */
    close() { for (const discard of active.values()) discard(); }
  };
}
