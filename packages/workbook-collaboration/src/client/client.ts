import { canonical } from "@quirekit/collab-service";
import { WorkbookError, type WorkbookEdit, type WorkbookReceipt, type WorkbookSession } from "@quirekit/workbook";
import { workbookRoomBytes } from "../room/log";
import { assertWorkbookRoomRequestSize } from "../room/request";
import type { WorkbookRoomCursor, WorkbookRoomFillMode, WorkbookRoomHistoryMove, WorkbookRoomOperation } from "../room/types";
import { createWorkbookRoomDraftClient } from "./staging";
import { createWorkbookRoomReplica } from "./replica";
import type { WorkbookRoomClient, WorkbookRoomClientOptions, WorkbookRoomTransport } from "./types";

/** @param transport - Authorized room protocol. @param options - Replica calculation and display basis.
 * @returns Workbook API for the editor and AI with all writes sent to the same room. */
export async function connectWorkbookRoom(transport: WorkbookRoomTransport, options: WorkbookRoomClientOptions = {}): Promise<WorkbookRoomClient> {
  const replica = createWorkbookRoomReplica(transport, options.workbook ?? {});
  try { await replica.refresh(); }
  catch (error) { await replica.close(); throw error; }
  const local = replica.workbook();
  const candidates = new Map<string, { request: WorkbookEdit; basis: WorkbookRoomCursor }>();
  const receipts = new Map<string, { kind: WorkbookRoomOperation["kind"]; sequence: number; receipt: WorkbookReceipt }>();
  const historyRequests = new Map<string, WorkbookRoomHistoryMove>();
  const fillRequests = new Map<string, WorkbookRoomFillMode>();
  const staging = transport.stage && transport.supportsStages?.() !== false
    ? createWorkbookRoomDraftClient(replica, request => transport.stage!(request), submit) : undefined;

  /** @param operation - Authored room operation. @returns Native receipt after the local view has installed it. */
  async function submit(operation: WorkbookRoomOperation): Promise<WorkbookReceipt> {
    assertWorkbookRoomRequestSize(workbookRoomBytes(operation));
    const response = await transport.submit(operation);
    await replica.refresh();
    if (replica.state().cursor.sequence < response.sequence) throw new WorkbookError("stale-revision", "The workbook receipt has not reached this replica.");
    const receipt = Object.freeze({ ...response.receipt, operationId: operation.operationId });
    receipts.set(operation.operationId, { kind: operation.kind, sequence: response.sequence, receipt });
    return receipt;
  }

  /** @param kind - Author history direction. @param operationId - Stable retry identity. @returns Local history receipt or null. */
  async function history(kind: "undo" | "redo", operationId: string): Promise<WorkbookReceipt | null> {
    const state = replica.state();
    const done = receipts.get(operationId);
    const pending = historyRequests.get(operationId);
    if (staging?.owns(operationId) || fillRequests.has(operationId) || done && done.kind !== kind || pending && pending.kind !== kind) throw new WorkbookError("operation-conflict", "This operation identity already belongs to a different action.");
    if (done) return done.receipt;
    if (!state.writable || !pending && !state.history[kind]) return null;
    const request = pending ?? { kind, operationId, basis: state.cursor };
    historyRequests.set(operationId, request);
    const receipt = await submit(request);
    historyRequests.delete(operationId);
    return receipt;
  }

  // The room protocol owns staging of shared documents, including every generated identity.
  const { beginStagedEdit: _localStaging, ...roomReads } = local;
  const workbook: WorkbookSession = {
    ...roomReads,
    get revision() { return local.revision; },
    ...(staging && { beginStagedEdit(request: Omit<WorkbookEdit, "commands">, caller) {
      if (receipts.has(request.operationId) || historyRequests.has(request.operationId) || fillRequests.has(request.operationId) || staging.owns(request.operationId)
        || [...candidates.values()].some(entry => entry.request.operationId === request.operationId)) {
        throw new WorkbookError("operation-conflict", "This operation identity is already in use.");
      }
      return staging.begin(request, caller);
    } }),
    history: () => replica.state().history,
    prepare(request) {
      const previous = receipts.get(request.operationId);
      if (staging?.owns(request.operationId) || historyRequests.has(request.operationId) || fillRequests.has(request.operationId) || previous && previous.kind !== "edit") {
        throw new WorkbookError("operation-conflict", "This operation identity already belongs to a history action.");
      }
      const basis = replica.state().cursor;
      const candidate = local.prepare(request);
      if (!candidates.has(candidate.id)) candidates.set(candidate.id, { basis, request: structuredClone(request) });
      return candidate;
    },
    async changeFillMode({ baseRevision, ...choice }, settings = {}) {
      settings.signal?.throwIfAborted();
      const state = replica.state();
      const { operationId, previousOperationId } = choice;
      if (settings.authorize?.() === false || !state.writable) throw new WorkbookError("permission-denied", "The workbook client cannot publish this edit.");
      const done = receipts.get(operationId), pending = fillRequests.get(operationId);
      const selection = choice.mode === "examples" && choice.pattern === undefined
        ? { operationId, previousOperationId, mode: choice.mode, reference: choice.reference } : choice;
      const proposed: WorkbookRoomFillMode = { ...selection, kind: "fill-mode", basis: pending?.basis ?? state.cursor };
      if (historyRequests.has(operationId) || staging?.owns(operationId) || done && done.kind !== "fill-mode"
        || [...candidates.values()].some(({ request }) => request.operationId === operationId)
        || pending && (pending.basis.revision !== baseRevision || canonical(pending) !== canonical(proposed))) {
        throw new WorkbookError("operation-conflict", "This operation identity already belongs to a different action.");
      }
      if (done) return done.receipt;
      const previous = receipts.get(previousOperationId);
      if (!pending && (state.cursor.revision !== baseRevision || previous?.sequence !== state.cursor.sequence)) {
        throw new WorkbookError("stale-revision", "工作簿已更新，请重新拖动填充。");
      }
      const request = pending ?? structuredClone(proposed);
      fillRequests.set(operationId, request);
      return submit({ ...request, ...(settings.acceptValidationWarnings && { acceptValidationWarnings: true }) });
    },
    inspectCandidate(id, read, settings = {}) {
      return staging?.inspect(id, read, settings) ?? local.inspectCandidate(id, read, settings);
    },
    async commit(id, settings = {}) {
      settings.signal?.throwIfAborted();
      if (settings.authorize?.() === false || !replica.state().writable) throw new WorkbookError("permission-denied", "The workbook client cannot publish this edit.");
      const staged = staging?.commit(id, settings);
      if (staged) return staged;
      const candidate = candidates.get(id);
      if (!candidate) throw new WorkbookError("unknown-candidate", "The workbook client no longer has this candidate.");
      const receipt = await submit({ kind: "edit", basis: candidate.basis, operationId: candidate.request.operationId, commands: candidate.request.commands,
        ...(settings.acceptValidationWarnings && { acceptValidationWarnings: true }), ...(settings.rebaseLiterals && { rebaseLiterals: true }) });
      local.cancel(id);
      return receipt;
    },
    cancel(id) {
      if (staging?.cancel(id)) return true;
      const captured = candidates.delete(id);
      return local.cancel(id) || captured;
    },
    getReceipt: operationId => receipts.get(operationId)?.receipt,
    undo: operationId => history("undo", operationId),
    redo: operationId => history("redo", operationId),
    close() {
      staging?.close();
      return replica.close();
    }
  };
  if (staging) local.onClose(staging.close);
  return {
    workbook: Object.freeze(workbook), state: replica.state, subscribe: replica.subscribe, refresh: replica.refresh,
    select: replica.select, subscribeSelections: replica.subscribeSelections,
    async restore(operationId, sequence, basis) {
      if (!replica.state().writable) throw new WorkbookError("permission-denied", "当前成员无法编辑此工作簿。");
      return submit({ kind: "restore", operationId, sequence, basis });
    },
    async protect(operationId, action, basis) {
      const state = replica.state();
      if (!state.writable || !state.protection?.canManage) {
        throw new WorkbookError("permission-denied", "当前成员没有管理区域保护的权限。");
      }
      return submit({ kind: "protect", operationId, action, basis });
    },
    async activity(query) {
      if (replica.state().status === "closed") throw new WorkbookError("closed", "The workbook room client is closed.");
      if (!transport.activity) throw new WorkbookError("command-unavailable", "The workbook host does not provide activity history.");
      return transport.activity(query);
    },
    async finalizations(query) {
      const { status, finalization } = replica.state();
      if (status === "closed") throw new WorkbookError("closed", "此共享工作簿已关闭。");
      if (!finalization || !transport.finalizations) throw new WorkbookError("command-unavailable", "此协作宿主尚未启用定稿。");
      return transport.finalizations(query);
    },
    async finalize(operationId, action, basis) {
      const { status, finalization } = replica.state();
      if (status === "closed") throw new WorkbookError("closed", "此共享工作簿已关闭。");
      if (!finalization) throw new WorkbookError("command-unavailable", "此协作宿主尚未启用定稿。");
      return submit({ kind: "finalize", operationId, action, basis });
    }
  };
}
