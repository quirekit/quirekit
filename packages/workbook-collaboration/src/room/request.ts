import { canonical } from "@quirekit/collab-service";
import { formatWorkbookRange, WorkbookError, workbookTransactionCommandLimit, type WorkbookEdit } from "@quirekit/workbook";
import type { WorkbookRoomDraftRequest } from "./draft/types";
import { validWorkbookRoomFinalizationAction } from "./finalization/catalog";
import type { WorkbookRoomCursor, WorkbookRoomOperation } from "./types";

/** Maximum UTF-8 operation size within a room submission. */
export const workbookRoomRequestByteLimit = 2 * 1024 * 1024;

/** @param bytes - Serialized operation size, without its transport envelope. */
export function assertWorkbookRoomRequestSize(bytes: number): void {
  if (bytes > workbookRoomRequestByteLimit) throw new WorkbookError("resource-limit", "Workbook request exceeds 2 MiB.");
}

/** @param value - Revision and sequence from a synchronization client. @returns Whether both counters are valid. */
export function validWorkbookRoomCursor(value: WorkbookRoomCursor | null | undefined): value is WorkbookRoomCursor {
  return Boolean(value && Number.isSafeInteger(value.revision) && value.revision >= 0 && Number.isSafeInteger(value.sequence) && value.sequence >= 0);
}

/** @param value - Protocol identity. @returns Whether it fits the stable key contract. */
export function validWorkbookRoomIdentity(value: unknown): value is string {
  return typeof value === "string" && value.length <= 200 && value.trim().length > 0;
}

/** @param operation - Received edit or history request. @returns Serialized identity and owned input for the room lane. */
export function captureWorkbookOperation(operation: WorkbookRoomOperation) {
  if (!operation || !validWorkbookRoomIdentity(operation.operationId) || !validWorkbookRoomCursor(operation.basis)
    || !["edit", "staged-edit", "fill-mode", "undo", "redo", "restore", "protect", "finalize"].includes(operation.kind)) throw new WorkbookError("invalid-input", "Invalid workbook collaboration request.");
  if (operation.kind === "edit" && (!validCommands(operation.commands)
      || operation.rebaseLiterals !== undefined && typeof operation.rebaseLiterals !== "boolean"
      || operation.acceptValidationWarnings !== undefined && typeof operation.acceptValidationWarnings !== "boolean")) {
    throw new WorkbookError("invalid-input", "Invalid workbook command batch.");
  }
  if (operation.kind === "staged-edit" && (!validWorkbookRoomIdentity(operation.stageId)
    || operation.acceptValidationWarnings !== undefined && typeof operation.acceptValidationWarnings !== "boolean")) {
    throw new WorkbookError("invalid-input", "Invalid workbook draft approval.");
  }
  if (operation.kind === "fill-mode" && (!validWorkbookRoomIdentity(operation.previousOperationId)
    || !["series", "copy", "formats", "withoutFormat", "examples", "generated"].includes(operation.mode)
    || operation.acceptValidationWarnings !== undefined && typeof operation.acceptValidationWarnings !== "boolean")) {
    throw new WorkbookError("invalid-input", "Invalid workbook fill mode change.");
  }
  if (operation.kind === "fill-mode" && operation.mode === "examples") {
    if (!validWorkbookRoomIdentity(operation.reference?.sheetId)
      || operation.pattern !== undefined && (!Number.isSafeInteger(operation.pattern) || operation.pattern < 1)) {
      throw new WorkbookError("invalid-input", "请选择有效的智能填充参考区域和结果。");
    }
    formatWorkbookRange(operation.reference);
  }
  if (operation.kind === "fill-mode" && operation.mode === "generated"
    && (!Array.isArray(operation.values) || !operation.values.length || operation.values.length > workbookTransactionCommandLimit
      || operation.values.some(cell => !cell || !["string", "number", "boolean"].includes(typeof cell.value)))) {
    throw new WorkbookError("invalid-input", "请选择有效的 AI 填充结果。");
  }
  if (operation.kind === "restore" && (!Number.isSafeInteger(operation.sequence) || operation.sequence < 0
    || operation.sequence >= operation.basis.sequence)) throw new WorkbookError("invalid-input", "选择一个早于当前工作簿的版本。");
  if (operation.kind === "protect") {
    const { action } = operation;
    if (!action || !(action.kind === "add" && validWorkbookRoomIdentity(action.range?.sheetId)
      || action.kind === "remove" && validWorkbookRoomIdentity(action.id))) {
      throw new WorkbookError("invalid-input", "请选择有效的保护区域。");
    }
    if (action.kind === "add") formatWorkbookRange(action.range);
  }
  if (operation.kind === "finalize" && !validWorkbookRoomFinalizationAction(operation.action)) {
    throw new WorkbookError("invalid-input", "请选择有效的定稿操作。");
  }
  const captured = capture(operation);
  return { ...captured, operation: captured.value };
}

/** @param input - Untrusted private collaboration message. @returns Bounded immutable request and identity. */
export function captureWorkbookRoomDraft(input: WorkbookRoomDraftRequest) {
  if (!input || !validWorkbookRoomCursor(input.basis) || !validWorkbookRoomIdentity(input.operationId)
    || (input.kind !== "append" && input.kind !== "discard")
    || input.kind === "append" && (!Number.isSafeInteger(input.step) || input.step < 1
      || input.step > workbookTransactionCommandLimit || !validCommands(input.commands))) {
    throw new WorkbookError("invalid-input", "Invalid workbook draft request.");
  }
  return capture(input);
}

/** @param commands - Command group from a room request. @returns Whether it fits the native dispatch envelope. */
function validCommands(commands: WorkbookEdit["commands"]): boolean {
  return Array.isArray(commands) && commands.length > 0 && commands.length <= workbookTransactionCommandLimit
    && commands.every(call => call && typeof call.name === "string"
      && (call.target === "workbook" || call.target !== null && typeof call.target === "object"));
}

/** @param value - Protocol payload. @returns Detached request and bounded canonical identity. */
function capture<Value>(value: Value) {
  let request: string;
  try { request = canonical(value); }
  catch { throw new WorkbookError("invalid-input", "Workbook messages must contain plain finite JSON."); }
  const bytes = new TextEncoder().encode(request).length;
  assertWorkbookRoomRequestSize(bytes);
  return { request, bytes, value: JSON.parse(request) as Value };
}
