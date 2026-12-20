import { v4 as uuidv4 } from "uuid";
import { createDocumentApproval } from "../document-sdk/approval";
import { QuireDocumentSdkError } from "../document-sdk/error";
import type { DocumentRequestState } from "../document-sdk/requests/types";
import { createDocumentSdkShell, type QuireDocumentSdkEnginePorts } from "../document-sdk/shell";
import type { QuireDocumentCaptureOptions } from "../document-sdk/types";
import { createPageEditingTools } from "./editing/tools";
import type { QuireAiPageReadingSessionOptions } from "./types";

/** @param options Host capture of the fixed-page source.
 * @returns A shared chat document handle and access to the immutable source of an admitted reading task.
 */
export function createQuireAiPageReadingSession<Source>(options: QuireAiPageReadingSessionOptions<Source>) {
  const documentId = options.documentId ?? uuidv4();
  const requests = new Map<string, DocumentRequestState & { readonly source: Source; readonly description?: string }>();
  let disposed = false;
  const canEdit = () => !disposed && (options.canEdit?.() ?? false);

  /** @param ports Shared document lifecycle. @param previews Shared approval controller.
   * @param captureOptions Selection policy for this turn. @returns The captured source and its tools.
   */
  function capture(ports: QuireDocumentSdkEnginePorts, previews: ReturnType<typeof createDocumentApproval>, captureOptions?: QuireDocumentCaptureOptions) {
    if (disposed) throw new QuireDocumentSdkError("disposed", "The reading session has closed.");
    const { revision, source, editing } = options.capture(captureOptions);
    const identity = Object.freeze({ id: uuidv4(), documentId, documentRevision: revision });
    // Named reading actions use their existing fixed-output pipeline. A command turn
    // mounts tools only over the exact source and page captured for that request.
    const tools = editing ? createPageEditingTools(editing, documentId, revision, ports, previews, canEdit) : [];
    const request = { identity, source, tools, selection: null, ...(editing && {
      description: `<document>${editing.pages} physical pages. Current page: ${editing.page + 1}.</document>`
    }) };
    requests.set(identity.id, request);
    return request;
  }

  /** @param id Captured request identity. @returns The source owned by this request. */
  function get(id: string) {
    const request = requests.get(id);
    if (!request) throw new QuireDocumentSdkError("stale-request", "The reading request has expired.");
    return request;
  }

  let captureIdentity: (options?: QuireDocumentCaptureOptions) => ReturnType<typeof capture>["identity"];
  const shell = createDocumentSdkShell({ documentId }, ports => {
    const previews = createDocumentApproval(ports.emit);
    captureIdentity = options => capture(ports, previews, options).identity;
    return {
      isOpen: () => !disposed, isEditable: canEdit, writeKey: requests, previews,
      requests: {
        capture: () => capture(ports, previews),
        get,
        release: id => { requests.delete(id); },
        destroy: () => { disposed = true; requests.clear(); }
      },
      onDestroy: () => () => {},
      destroy: () => {}
    };
  });
  const document = Object.freeze({
    ...shell, selectionReference: options.selectionReference,
    /** @param captureOptions Initial selection policy. @returns Identity passed to the shared responder. */
    captureRequest(captureOptions?: QuireDocumentCaptureOptions) { return captureIdentity(captureOptions); },
    /** @param requestId Captured request. @returns Its bounded fixed-page context. */
    describeRequest(requestId: string) { return requests.get(requestId)?.description; }
  });
  return { document, get };
}
