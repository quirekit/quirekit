import { QuireDocumentSdkError } from "../document-sdk/error";
import { Type } from "typebox";
import type { QuireDocumentTool } from "../document-tools";

const parameters = Type.Object({
  page: Type.Integer({ minimum: 1, description: "Physical page number, starting at 1." })
}, { additionalProperties: false });

/**
 * Offer one page at a time. Image-capable models may use this to resolve a visual uncertainty.
 * @param picture - Host-rendered PNG of a zero-based page without selection or editing controls.
 * @returns Read-only image tool for the current document.
 */
export function createPageLookTool(picture: (index: number, signal: AbortSignal) => Promise<Uint8Array>): QuireDocumentTool<typeof parameters> {
  return {
    name: "page_look", label: "View page", parameters, effect: "read", images: true,
    description: "Inspect one rendered page only for visual questions like layout, figures or overlap. Prefer document_read for text and exact edits.",
    async execute({ page }, context) {
      context.signal.throwIfAborted();
      let bytes: Uint8Array;
      try {
        bytes = await picture(page - 1, context.signal);
      } catch (error) {
        context.signal.throwIfAborted();
        if (error instanceof QuireDocumentSdkError) throw error;
        throw new QuireDocumentSdkError("page-unavailable", "No rendered picture of that page is available. Use document_read with page instead.");
      }
      context.signal.throwIfAborted();
      let binary = "";
      for (let start = 0; start < bytes.length; start += 8192) {
        binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
      }
      return { value: { page }, summary: `Page ${page}.`, images: [{ mimeType: "image/png", data: btoa(binary) }] };
    }
  };
}
