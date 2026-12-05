import { v4 as uuidv4 } from "uuid";
import { QuireDocumentSdkError } from "../document-sdk/error";
import type { QuireDocumentTool } from "../document-tools";
import type { QuireAiWorkbookPort, QuireAiWorkbookSdkOptions, WorkbookAiRequest } from "./types";
import { presentWorkbookRange } from "./view";

/**
 * @param workbook - Session with stable sheet identities and revision.
 * @param options - Trusted selection and document policy.
 * @param tools - Tools mounted when a request is captured.
 * @returns SDK request store whose targets are native worksheet coordinates.
 */
export function createWorkbookRequests(
  workbook: QuireAiWorkbookPort, options: QuireAiWorkbookSdkOptions, tools: () => readonly QuireDocumentTool[]
) {
  const requests = new Map<string, WorkbookAiRequest>();
  return {
    /** @returns A request pinned to the current content and selection. */
    capture(): WorkbookAiRequest {
      const id = uuidv4();
      const revision = options.task?.revision ?? workbook.revision;
      const canRead = options.authorizeRead?.() !== false;
      const range = canRead ? options.task?.source ?? options.selection?.() ?? null : null;
      const request: WorkbookAiRequest = {
        identity: { id, documentId: workbook.id, documentRevision: String(revision) },
        revision, range: range === null ? null : Object.freeze({ ...range }),
        activeWorksheetId: canRead ? options.activeWorksheetId?.() ?? null : null,
        selection: null,
        tools: tools(),
        ranges: new Map()
      };
      requests.set(id, request);
      return request;
    },
    /** @param id - Captured request ID. @returns Live request. */
    get(id: string): WorkbookAiRequest {
      const request = requests.get(id);
      if (!request) throw new QuireDocumentSdkError("unknown-request", "The workbook request has expired. Capture a new selection or read the workbook again.");
      return request;
    },
    /** @param id - Request which has finished. */
    release(id: string): void { requests.delete(id); },
    /** Discards every captured selection and issued range. */
    destroy(): void { requests.clear(); }
  };
}

/**
 * @param workbook - Live workbook.
 * @param request - Captured request.
 * @returns Context for the shared conversation host.
 */
export function describeWorkbookRequest(workbook: QuireAiWorkbookPort, request: WorkbookAiRequest): string {
  if (workbook.revision !== request.revision) return "The captured workbook revision is no longer current. Ask for a new request.";
  const visible = workbook.worksheets?.().filter(sheet => !sheet.visibility || sheet.visibility === "visible");
  const sheets = visible?.slice(0, 12).map(({ id, name, dashboard }) => ({ sheetId: id, name,
    ...(dashboard && { dashboardComponents: dashboard.components.length }) }));
  const directory = sheets?.length
    ? ` Visible worksheets with exact sheetId values: ${JSON.stringify(sheets)}. Use document_read with {} for the full directory.` : "";
  const range = request.range;
  const active = visible?.find(sheet => sheet.id === (request.activeWorksheetId ?? range?.sheetId));
  if (active?.dashboard) {
    const sheetId = active.id;
    return `Selected dashboard ${JSON.stringify(active.name)}. Read its layout and settings with document_read ${JSON.stringify({ dashboards: { sheetId } })}. For a requested appearance change, call document_edit with updateDashboard and target ${JSON.stringify({ sheetId, range: "A1" })}. The native review shows the changed settings.${directory}`;
  }
  if (!range) return `Workbook revision ${request.revision}.${directory || " Use document_read to discover its worksheets and data."}`;
  const name = workbook.sheetName(range.sheetId);
  const target = presentWorkbookRange(range);
  return `Selected worksheet ${JSON.stringify(name)}, range ${target.range}. Captured target: ${JSON.stringify(target)}. Use document_read with {"selection":{}} for the selected cells, or {"range":"A1"} for an explicit A1 address on the same sheet.${directory}`;
}
