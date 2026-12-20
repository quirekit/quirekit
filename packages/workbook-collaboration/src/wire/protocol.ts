import { WorkbookError, WorkbookValidationError } from "@quirekit/workbook";
import { validWorkbookRoomIdentity } from "../room/request";
import type { WorkbookSocketFailure, WorkbookSocketRequest } from "./types";

/** Socket subprotocol for the current room request and journal format. */
export const workbookSocketProtocol = "quire-workbook-v1";
/** Private-use close code that withdraws the confirmed replica for this connection credential. */
export const workbookSocketAccessWithdrawn = 4003;

/** @param text - Size-limited incoming text frame. @returns Typed envelope, or null when no request identity can be read. */
export function readWorkbookSocketRequest(text: string): WorkbookSocketRequest | null {
  let request: WorkbookSocketRequest;
  try { request = JSON.parse(text) as WorkbookSocketRequest; } catch { return null; }
  if (!request || typeof request !== "object") return null;
  if (request.kind === "selection") return text.length <= 2048 && Object.hasOwn(request, "value") ? request : null;
  if (!validWorkbookRoomIdentity(request.id)) return null;
  if (request.kind === "hello" && validWorkbookRoomIdentity(request.room)
    && typeof request.credential === "string" && request.credential.length > 0 && request.credential.length <= 4096) return request;
  if (request.kind === "sync" && Object.hasOwn(request, "after") || (request.kind === "submit" || request.kind === "receipt") && request.operation
    || (request.kind === "activity" || request.kind === "finalizations") && request.query || request.kind === "stage" && request.request) return request;
  return null;
}

/** @param error - Failure in workbook execution or a host resource. @returns Safe public error without stack or host details. */
export function presentWorkbookSocketFailure(error: unknown): WorkbookSocketFailure {
  if (error instanceof WorkbookValidationError) return {
    code: error.code, message: error.message, validation: { count: error.count, issues: error.issues }
  };
  if (error instanceof WorkbookError) return { code: error.code, message: error.message.slice(0, 1024) };
  return { code: "unavailable", message: "The workbook room is unavailable. Reconnect and retry the same operation." };
}

/** @param failure - Server response. @returns The same error contract used for local validation and command failures. */
export function readWorkbookSocketFailure(failure: WorkbookSocketFailure): Error {
  const { validation, message, code } = failure;
  if (validation?.issues.length && (code === "validation-blocked" || code === "validation-warning")) {
    return new WorkbookValidationError(validation.issues, validation.count, code === "validation-blocked");
  }
  return code === "unavailable" ? new Error(message) : new WorkbookError(code, message);
}
