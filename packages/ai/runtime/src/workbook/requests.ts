import { v4 as uuidv4 } from "uuid";
import { QuireDocumentSdkError } from "../document-sdk/error";
import type { QuireDocumentTool } from "../document-tools";
import type { QuireAiWorkbookPort, QuireAiWorkbookSdkOptions, WorkbookAiRequest } from "./types";
import { captureWorkbookView } from "./selection/capture";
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
      const selected = canRead ? options.task?.source ?? options.selection?.() ?? null : null;
      const range = selected && "sheetId" in selected ? selected : null;
      const request: WorkbookAiRequest = {
        identity: { id, documentId: workbook.id, documentRevision: String(revision) },
        ...(selected && "displayRange" in selected && { view: captureWorkbookView(workbook, selected) }),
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
 * @param review - Whether an ordinary edit will be presented for approval.
 * @returns Context for the shared conversation host.
 */
export function describeWorkbookRequest(workbook: QuireAiWorkbookPort, request: WorkbookAiRequest, review = false): string {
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
  if (request.view) {
    if (!request.view.enclosure) return `This selection cannot be mapped safely. Ask for a smaller selection in one region with visible records.${directory}`;
    if (!request.view.isCurrent()) return "The worksheet view changed. Ask for a new request with the current selection.";
    const target = JSON.stringify({ ref: request.view.ref });
    return `Visible selection in display order on ${JSON.stringify(workbook.sheetName(request.view.displayRange.sheetId))}. `
      + `This turn's target is ${target}. All earlier references have expired. Read {"selection":{}} with document_read for original worksheet addresses. `
      + `To write values or formulas to this selection use setCells with this exact target and only params.cells, ${request.view.rows.length} rows by ${request.view.columns.length} columns in display order. `
      + 'Use one nested array per row, even for one column, e.g. [[{"kind":"value","value":"text"}]]. Null clears a cell. For formulas use {"kind":"formula","formula":"=..."} with original worksheet addresses. '
      + 'Use this exact target for setCellFormat to style all visible cells, or clearCells with params {} only when asked to clear their contents. Do not expand to an A1 range. '
      + "For fillCells use this exact target, count sourceLength in visible positions and omit rowOffsets and skipRowOffsets. Set overwrite:true only with user permission. "
      + "For a text replacement in the selection use replaceMatchingCells with this exact target and params query and replacement. Omit onlyCells. "
      + (review ? "For a requested selection edit, stage it with document_edit to show the approval card. A chat reply alone cannot request approval. " : "")
      + 'For a what-if only, use the same target for evaluateEdit and its selection edit, with params.read={"op":"readRange"}.'
      + directory;
  }
  if (!range) return `Workbook revision ${request.revision}.${directory || " Use document_read to discover its worksheets and data."}`;
  const name = workbook.sheetName(range.sheetId);
  const target = presentWorkbookRange(range);
  return `Selected worksheet ${JSON.stringify(name)}, range ${target.range}. Captured target: ${JSON.stringify(target)}. Use document_read with {"selection":{}} for the selected cells, or {"range":"A1"} for an explicit A1 address on the same sheet.${directory}`;
}
