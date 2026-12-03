import { WorkbookError } from "@quirekit/workbook";

/** @returns Generic absence or fencing of the expected authority. */
export function workbookRoomUnavailable(): WorkbookError { return new WorkbookError("stale-revision", "The workbook room owner is unavailable. Reconnect to load its durable head."); }

/** @param reason - Room lane rejection. @throws The corresponding retryable workbook error. */
export function workbookRoomAdmissionFailure(reason: string): never {
  throw reason === "fenced" ? workbookRoomUnavailable() : new WorkbookError("resource-limit", "The workbook room is busy. Retry this exact operation.");
}
