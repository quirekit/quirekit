import { formatWorkbookRange, parseWorkbookRange, WorkbookError, type WorkbookRange } from "@quirekit/workbook";
import { Type } from "typebox";
import { v4 as uuidv4 } from "uuid";
import { QuireDocumentSdkError } from "../document-sdk/error";
import { requireCurrentView } from "./selection/capture";
import type { QuireAiWorkbookPort, WorkbookAiRequest, WorkbookAiTarget } from "./types";

/** Typed form used by document tools to address a worksheet range. */
export const workbookTargetSchema = Type.Union([
  Type.Object({ ref: Type.String({ minLength: 1, maxLength: 120, description: "A range reference returned by document_read in this request." }) }, { additionalProperties: false }),
  Type.Object({
    sheetId: Type.String({ minLength: 1, maxLength: 255, description: "Worksheet identity from the directory." }),
    range: Type.String({ minLength: 2, maxLength: 26, description: "One A1 range on that worksheet." })
  }, { additionalProperties: false })
]);

/**
 * @param request - Owning request.
 * @param target - Range obtained from read, or an explicit A1 location on a known sheet.
 * @returns Validated coordinates for the workbook.
 */
export function resolveWorkbookTarget(request: WorkbookAiRequest, target: WorkbookAiTarget): WorkbookRange {
  if ("sheetId" in target) return parseWorkbookRange(target.sheetId, target.range);
  if (request.view?.ref === target.ref) throw new QuireDocumentSdkError("invalid-input",
    "A visible selection reference supports readRange, setCells, pasteCells, clearCells, setCellFormat, fillCells and replaceMatchingCells only. Other operations need explicit worksheet addresses.");
  const range = request.ranges.get(target.ref);
  if (!range) throw new QuireDocumentSdkError("stale-target", "This range reference does not belong to the current request. Read the range again.");
  return range;
}

/**
 * @param request - Owning request.
 * @param range - Range exposed by a read.
 * @returns A request-local opaque reference.
 */
export function issueWorkbookRange(request: WorkbookAiRequest, range: WorkbookRange): string {
  const a1 = formatWorkbookRange(range);
  for (const [ref, registered] of request.ranges) {
    if (registered.sheetId === range.sheetId && formatWorkbookRange(registered) === a1) return ref;
  }
  if (request.ranges.size >= 1_000) throw new QuireDocumentSdkError("resource-limit", "Start a new request before reading more ranges.");
  const ref = `r${uuidv4()}`;
  request.ranges.set(ref, Object.freeze({ ...range }));
  return ref;
}

/**
 * @param workbook - Current workbook.
 * @param request - Captured base revision.
 */
export function requireCurrentWorkbook(workbook: QuireAiWorkbookPort, request: WorkbookAiRequest): void {
  if (workbook.revision !== request.revision) {
    throw new QuireDocumentSdkError("stale-revision", "The workbook changed after this request started. Read the current workbook in a new request before continuing.");
  }
  requireCurrentView(request.view);
}

/**
 * Converts normal workbook failures through the shared SDK error contract.
 * @param error - Error returned by a workbook port.
 */
export function rethrowWorkbookError(error: unknown): never {
  if (error instanceof WorkbookError) throw new QuireDocumentSdkError(error.code, error.message);
  throw error;
}
