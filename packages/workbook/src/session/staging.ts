import type { createWorkbookCommands } from "../commands/registry";
import { assertWorkbookCommentActor } from "../comments/model";
import type { WorkbookValidationError } from "../data/validation/evaluation/evaluate";
import { WorkbookError } from "../model/error";
import { assertWorkbookStagedSpillWrites } from "./calculation/spill";
import { describeWorkbookDraft, describeWorkbookStagedStep } from "./candidates";
import { workbookDraftCalculationGroups } from "./draft/calculation";
import { createWorkbookDraftPlanner } from "./draft/planner";
import { readDraftConditionalMatches, readDraftConditionalThreshold } from "./calculation/colors";
import { createWorkbookDraftView, projectWorkbookDraft } from "./inspect";
import type { WorkbookJournalStagedEdit } from "./journal/types";
import type { openWorkbookPublication } from "./publication/runtime";
import { workbookDraftTargets } from "./ranges";
import { assertWorkbookCommitCaller, staleRevision } from "./request";
import type {
  WorkbookCandidate, WorkbookCommitOptions, WorkbookDraft, WorkbookDraftSource, WorkbookEdit,
  WorkbookSessionOptions
} from "./types";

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
    let projected: WorkbookDraft | undefined;
    let projectedPendingWrites = false;
    let recalculationBasis: WorkbookDraft["formulaResultsChange"];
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
      projected = undefined;
      recalculationBasis = undefined;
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

    /** @param next - Authorized prefix whose dependent formula values are needed.
     * @param pendingDerivedWrites - Input validation waits for the complete draft. */
    async function installProjection(next: WorkbookDraft, pendingDerivedWrites = false): Promise<void> {
      assertCurrent(next);
      if (projected === next && (!projectedPendingWrites || pendingDerivedWrites)) return;
      if (patch && projection) assertWorkbookStagedSpillWrites(projection.formulaSpills(), patch, next);
      releaseProjection();
      warning = undefined;
      projection = await projectWorkbookDraft(workbook, options, source.authorize, source.commentActor,
        next, () => assertCurrent(next), { pendingDerivedWrites, recalculationBasis, onValidationWarning: issue => { warning = issue; } });
      assertCurrent(next);
      patch = projection.projectedDraft;
      projected = next;
      projectedPendingWrites = pendingDerivedWrites;
      if (next.recalculation) recalculationBasis ??= patch.formulaResultsChange;
    }

    assertCurrent();
    // Keep authored data on the original revision. Calculated values and conditional formula matches advance together.
    const planner = createWorkbookDraftPlanner(commands, {
      ...source,
      result: address => projection?.calculation.read(address) ?? source.result(address),
      calculationPending: () => projection ? projection.formulaPendingRevision() !== undefined : source.calculationPending(),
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
          const groups = workbookDraftCalculationGroups(copied, commands, source);
          if (groups.length > 1) workbookDraftTargets([...allCalls, ...copied], commands.targetScope);

          // A command that consumes results sees prior writes and visibility through a calculated checkpoint.
          for (const group of groups) {
            const next = await planner.appendCalculated(group, async probes => {
              assertCurrent();
              const matches = await (projection ?? workbook).calculation.testFilterFormulas(probes);
              assertCurrent();
              return matches;
            }, next => installProjection(next, true));
            await installProjection(next);
            planner.calculated();
            allCalls.push(...group);
            stepEnds.push(allCalls.length);
          }
          return describeWorkbookStagedStep(patch!);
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
          step: describeWorkbookStagedStep(patch),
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
