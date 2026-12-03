import type { WorkbookErrorCode } from "./types";

/** Rejected workbook operation with a stable code for hosts. */
export class WorkbookError extends Error {
  /**
   * @param code - Failure classification.
   * @param message - Safe explanation.
   * @param options - Optional underlying cause.
   */
  constructor(readonly code: WorkbookErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "WorkbookError";
  }
}
