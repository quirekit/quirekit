import { QuireDocumentSdkError } from "../document-sdk/error";
import { Type } from "typebox";
import type { QuireDocumentTool } from "../document-tools";

const parameters = Type.Object({
  page: Type.Integer({ minimum: 1, description: "Physical page number, starting at 1." })
}, { additionalProperties: false });

/**
 * Offer one page at a time. Image-capable models may use this to resolve a visual uncertainty.
 * @param picture - Host-rendered PNG of a zero-based page without selection or editing controls.
 * @param selection - Optional request membership. Only an explicitly empty set allows a full page.
 * @returns Read-only image tool for the current document.
 */
export function createPageLookTool(
  picture: (index: number, signal: AbortSignal, ids?: readonly string[]) => Promise<Uint8Array>,
  selection?: ((requestId: string) => readonly string[] | undefined) | undefined
): QuireDocumentTool<typeof parameters> {
  return {
    name: "page_look", label: "View page", parameters, effect: "read", images: true,
    description: selection
      ? "Inspect the rendered selection captured with this request. Only when nothing was selected is the whole page shown. Use document_read for exact details."
      : "Inspect one rendered page only for visual questions like layout, figures or overlap. Prefer document_read for text and exact edits.",
    async execute({ page }, context) {
      context.signal.throwIfAborted();
      const ids = context.requestId ? selection?.(context.requestId) : undefined;
      if (selection && !ids) throw new QuireDocumentSdkError("stale-target", "The selection for this request is unavailable.");
      let bytes: Uint8Array;
      try {
        bytes = await picture(page - 1, context.signal, ids);
      } catch (error) {
        context.signal.throwIfAborted();
        if (error instanceof QuireDocumentSdkError) throw error;
        throw new QuireDocumentSdkError("page-unavailable", `Page ${page} cannot be pictured, and asking for it again will not help. Read it with document_read and page ${page}, and say that its appearance was not checked.`);
      }
      context.signal.throwIfAborted();
      let binary = "";
      for (let start = 0; start < bytes.length; start += 8192) {
        binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
      }
      return { value: { page }, summary: ids?.length ? `Selection on page ${page}.` : `Page ${page}.`, images: [{ mimeType: "image/png", data: btoa(binary) }] };
    }
  };
}
