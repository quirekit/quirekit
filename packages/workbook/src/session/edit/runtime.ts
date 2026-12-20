import { WorkbookError } from "../../model/error";
import type { WorkbookFillModeChange } from "../../data/fill/types";
import { createNumberEdits } from "../numbers/runtime";
import { createWorkbookCandidates } from "../candidates";
import { prepareWorkbookDraft } from "../draft/planner";
import { workbookEditFingerprint } from "../fingerprint";
import { createWorkbookHistory } from "../history";
import { projectWorkbookDraft } from "../inspect";
import { createWorkbookStaging } from "../staging";
import { prepareWorkbookFillReplacement } from "../structure/refill";
import { assertWorkbookCommitCaller, checkOperationId, staleRevision } from "../request";
import type { WorkbookCommitOptions, WorkbookDraft, WorkbookEdit, WorkbookReceipt } from "../types";
import type { WorkbookSessionEditMethods, WorkbookSessionEditOptions } from "./types";

/**
 * Owns native edit candidates and all local inverse patches for one workbook session.
 * @param ports - Published workbook, writer lane, lifetime and command registry.
 * @returns Public edit methods and the lifecycle used by the journal and session.
 */
export function createWorkbookSessionEdits(ports: WorkbookSessionEditOptions) {
  const { workbook, options, draftSource, commands, inspect, assertOpen, enqueue, persist } = ports;
  const { publish } = workbook;
  const candidates = createWorkbookCandidates();
  const history = createWorkbookHistory(workbook.revision);
  const directReceipts = new Map<string, { fingerprint: string; receipt: WorkbookReceipt }>();
  const staging = createWorkbookStaging(workbook, options, draftSource, commands,
    (request, draft, stepEnds) => candidates.prepare(request, () => draft, stepEnds), options.stagedEditLimit);

  const numbers = createNumberEdits(ports, history, directReceipts, id => candidates.has(id) || staging.owns(id));

  /** @param request - Mode and exact revision. @param previous - Original-to-current fill captured by the authority.
   * @param caller - Validation approval and live grant. @param record - Installs the single local undo action.
   * @returns The exact current-to-next publication. */
  async function replaceFill(request: WorkbookFillModeChange, previous: WorkbookDraft, caller: WorkbookCommitOptions,
    record?: (draft: WorkbookDraft, receipt: WorkbookReceipt) => void): Promise<WorkbookReceipt> {
    /** Checks the same lifetime and revision before and after calculation. */
    function check(): void {
      assertOpen();
      assertWorkbookCommitCaller(caller);
      if (request.baseRevision !== workbook.revision) throw staleRevision();
    }
    check();
    const { draft, desired } = await prepareWorkbookFillReplacement(commands, draftSource, previous, request,
      candidate => projectWorkbookDraft(workbook, options, draftSource.authorize, draftSource.commentActor,
        candidate, check, { pendingDerivedWrites: true }));
    return publish("commit", request.operationId, draft, check, (event, undo) => record?.(undo, event.receipt),
      { fill: { previous, desired }, acceptWarnings: caller.acceptValidationWarnings, persist });
  }

  /**
   * @param kind - Undo or redo.
   * @param operationId - Logical history identity.
   * @param expectedRevision - Optional revision observed by the caller when requesting history.
   * @returns Canonical receipt, or null when history cannot move.
   */
  function moveHistory(kind: "undo" | "redo", operationId: string, expectedRevision?: number): Promise<WorkbookReceipt | null> {
    return enqueue(async () => {
      assertOpen();
      checkOperationId(operationId);
      if (candidates.has(operationId) || staging.owns(operationId) || directReceipts.has(operationId)) throw new WorkbookError("operation-conflict", "This identity already belongs to an edit.");
      // A host commit may have finished while this request waited for the writer. Retries retain their original result.
      if (expectedRevision !== undefined && workbook.revision !== expectedRevision && !history.has(operationId)) return null;
      return history.move(kind, operationId, (draft, record) => "numericRange" in draft
        ? numbers.move(kind, operationId, draft, record)
        : publish(kind, operationId, draft, assertOpen, record, { persist }));
    });
  }

  /** @param request - New private transaction. @param caller - Trusted lifetime.
   * @returns A staged edit bound to the requested revision. */
  function beginStagedEdit(request: Omit<WorkbookEdit, "commands">, caller?: Pick<WorkbookCommitOptions, "signal" | "authorize">) {
    assertOpen();
    checkOperationId(request.operationId);
    if (history.has(request.operationId) || candidates.has(request.operationId) || staging.owns(request.operationId) || directReceipts.has(request.operationId)) {
      throw new WorkbookError("operation-conflict", "This identity already belongs to another workbook operation.");
    }
    return staging.begin(request, caller);
  }

  const methods: WorkbookSessionEditMethods = {
    /** @param request - Revision and native commands. @returns Reviewable edit candidate. */
    prepare(request) {
      assertOpen();
      checkOperationId(request.operationId);
      if (history.has(request.operationId) || staging.owns(request.operationId) || directReceipts.has(request.operationId)) throw new WorkbookError("operation-conflict", "This identity already belongs to another workbook operation.");
      return candidates.prepare(request, () => {
        if (request.baseRevision !== workbook.revision) throw staleRevision();
        return prepareWorkbookDraft(commands, request.commands, draftSource);
      });
    },
    /** @param input - New mode for the most recent fill. @param caller - Current authorization. @returns The replacement receipt. */
    changeFillMode(input, caller = {}) {
      const request = structuredClone(input);
      return enqueue(async () => {
        assertOpen();
        assertWorkbookCommitCaller(caller);
        const { operationId, previousOperationId } = request;
        checkOperationId(operationId);
        checkOperationId(previousOperationId);
        const fingerprint = workbookEditFingerprint(request);
        const saved = directReceipts.get(operationId);
        if (saved?.fingerprint === fingerprint) return saved.receipt;
        if (saved || candidates.has(operationId) || history.has(operationId) || staging.owns(operationId)) {
          throw new WorkbookError("operation-conflict", "This identity already belongs to another workbook operation.");
        }
        const last = history.lastFill();
        if (!last || last.receipt.operationId !== previousOperationId) throw new WorkbookError("operation-conflict", "这次填充已失效，请重新拖动填充。");
        return replaceFill(request, last.draft, caller, (draft, receipt) => {
          history.replaceFill(draft, receipt);
          directReceipts.set(operationId, { fingerprint, receipt });
        });
      });
    },
    ...(ports.local && (!options.calculation || options.calculation.openFromInputs) && { transformNumbers: numbers.apply }),
    beginStagedEdit,
    /** @param id - Candidate identity. @param read - Read against the detached result. @param options - Caller lifetime and grants. @returns The read result. */
    async inspectCandidate(id, read, options = {}) {
      assertOpen();
      assertWorkbookCommitCaller(options);
      const entry = candidates.get(id);
      if (!entry.draft) throw new WorkbookError("unknown-candidate", "The workbook candidate is already settled.");
      return inspect(entry.draft, read, () => {
        assertOpen();
        assertWorkbookCommitCaller(options);
        if (entry.preview.baseRevision !== workbook.revision) throw staleRevision();
        if (!candidates.get(id).draft) throw new WorkbookError("unknown-candidate", "The workbook candidate is already settled.");
      });
    },
    /** @param id - Reviewed candidate. @param options - Live grants, expiry and validation acceptance. @returns Its canonical receipt. */
    commit(id, options = {}) {
      return enqueue(async () => {
        assertOpen();
        assertWorkbookCommitCaller(options);
        const entry = candidates.get(id);
        if (entry.receipt) return entry.receipt;
        if (entry.preview.baseRevision !== workbook.revision) throw staleRevision();
        const { operationId } = entry.preview;
        const draft = entry.draft!;
        return publish("commit", operationId, draft, () => {
          assertWorkbookCommitCaller(options);
          candidates.get(id);
        }, ({ receipt }, resolved) => {
          candidates.settle(id, receipt);
          history.record(resolved, receipt);
        }, { acceptWarnings: options.acceptValidationWarnings, persist });
      });
    },
    cancel: candidates.cancel,
    /** @param operationId - Earlier operation identity. @returns Its receipt if it settled in this session. */
    getReceipt(operationId) { return candidates.receipt(operationId) ?? history.receipt(operationId) ?? directReceipts.get(operationId)?.receipt; },
    undo: (operationId, revision) => moveHistory("undo", operationId, revision),
    redo: (operationId, revision) => moveHistory("redo", operationId, revision),
    history: history.available,
    // Replicated journals may publish changes outside this local stack.
    ...(ports.local && { historyPosition: history.position }),
  };

  return {
    methods,
    beginStagedEdit,
    resetHistory: history.reset,
    /** @param input - Reviewed fill mode. @param previous - Original fill patch. @param caller - Current grant.
     * @returns Replacement written through the same lane as local history. */
    replacePublishedFill(input: WorkbookFillModeChange, previous: WorkbookDraft, caller: WorkbookCommitOptions = {}): Promise<WorkbookReceipt> {
      return enqueue(() => replaceFill(input, previous, caller));
    },
    /** Releases all private edits and local history after closure is announced. */
    close(): void {
      staging.close();
      candidates.clear();
      history.clear();
      directReceipts.clear();
    }
  };
}
