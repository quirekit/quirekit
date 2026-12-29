import { Type } from "typebox";
import { readSelectionPage, selectionReadParameter } from "../selection/read";
import { QuireDocumentSdkError } from "../document-sdk/error";
import type { QuireDocumentTool } from "../document-tools";
import { excerptBlock, sliceBlocks } from "./snapshot";
import type { QuireAiBlockRequest, QuireAiBlockSnapshot, QuireAiIndexedBlock } from "./types";

/** An opaque block label shared by reads and edits. */
export const blockId = Type.String({ pattern: "^b[1-9][0-9]*$", description: "Block id returned by document_read." });

const readParameters = Type.Object({
  page: Type.Optional(Type.Integer({ minimum: 1, description: "Filter by 1-based page number. Keep this filter with from." })),
  from: Type.Optional(blockId),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 20, description: "Maximum blocks per page, default 20." })),
  find: Type.Optional(Type.String({ minLength: 1, maxLength: 600, description: "Exact text to search for, matching case." })),
  block: Type.Optional(blockId),
  offset: Type.Optional(Type.Integer({ minimum: 0, description: "nextOffset returned by a previous full block read." })),
  selection: selectionReadParameter
}, { additionalProperties: false });

/**
 * @param block - Canonical reading unit.
 * @returns Page and semantics known by the editor.
 */
function blockLocation(block: QuireAiIndexedBlock): string {
  return [block.page === undefined ? undefined : `page ${block.page}`, block.role].filter(Boolean).join(", ");
}

/**
 * Builds the shared paged reader. Only text returned by this tool can be used as an observed edit target.
 * @param read - Current canonical snapshot.
 * @param request - Private request target.
 * @param canInsert - Whether the current host permits a draft in this turn.
 * @returns Read-only document tool.
 */
export function createBlockReadTool(read: () => QuireAiBlockSnapshot, request: (id?: string) => QuireAiBlockRequest,
  canInsert: (id?: string) => boolean): QuireDocumentTool<typeof readParameters> {
  return {
    name: "document_read", label: "Read Document", effect: "read", parameters: readParameters,
    description: "Reads selectable text in document order, with stable block ids and page numbers when available. Continue a listing with from=next. Search literally with find, read an entire block with block and its nextOffset, or use selection:{} to read text selected for this turn.",
    async execute(input, context) {
      context.signal.throwIfAborted();
      const target = request(context.requestId);
      const snapshot = read();
      const blank = snapshot.blocks.length === 1 ? snapshot.blocks[0] : undefined;
      const hint = blank?.draftable && blank.writable && blank.text === "" && snapshot.revision === target.identity.documentRevision &&
        canInsert(context.requestId) ? " (blank body: insert available)" : "";
      if (input.page !== undefined && (input.block || input.selection)) throw new QuireDocumentSdkError("invalid-input", "Use page only for block listings.");
      if (input.selection !== undefined) {
        const captured = target.captured;
        if (!captured) return readSelectionPage(undefined, 0, () => "");
        return readSelectionPage(captured.revision === snapshot.revision ? target.selection : null, input.selection.offset ?? 0,
          (from, to) => sliceBlocks(captured, from, to));
      }
      if (input.block !== undefined) {
        const block = snapshot.byId.get(input.block);
        if (!block) throw new QuireDocumentSdkError("stale-target", "This block is no longer in the document. Read the current document for its ids.");
        const offset = input.offset ?? 0;
        if (offset > block.text.length || /[\uDC00-\uDFFF]/u.test(block.text[offset] ?? "") && /[\uD800-\uDBFF]/u.test(block.text[offset - 1] ?? "")) {
          throw new QuireDocumentSdkError("invalid-input", "Use the continuation offset returned by the previous read.");
        }
        snapshot.observed.add(block.id);
        const excerpt = excerptBlock(block.text, offset, 8_000);
        const value = { id: block.id, page: block.page, role: block.role, ...excerpt };
        const next = excerpt.nextOffset === undefined ? "" : `\nContinue with block=${block.id}, offset=${excerpt.nextOffset}.`;
        return { value, summary: `[${block.id}] ${blockLocation(block)} ${JSON.stringify(excerpt.text)}${hint}${next}` };
      }
      const first = input.from === undefined ? 0 : snapshot.byId.get(input.from)?.index;
      if (first === undefined) throw new QuireDocumentSdkError("stale-target", "The continuation block is gone. Begin the read again.");
      const blocks = [];
      let next: string | undefined;
      for (let index = first; index < snapshot.blocks.length; index++) {
        const block = snapshot.blocks[index]!;
        if (input.page !== undefined && block.page !== input.page) continue;
        const offset = input.find === undefined ? 0 : block.text.indexOf(input.find);
        if (offset < 0) continue;
        if (blocks.length >= (input.limit ?? 20)) { next = block.id; break; }
        const excerpt = excerptBlock(block.text, offset, Math.max(360, input.find?.length ?? 0));
        blocks.push({ id: block.id, page: block.page, role: block.role, text: excerpt.text, truncated: offset > 0 || excerpt.nextOffset !== undefined });
        snapshot.observed.add(block.id);
      }
      const rows = blocks.map(block => {
        const location = [block.page === undefined ? undefined : `page ${block.page}`, block.role].filter(Boolean).join(", ");
        return `[${block.id}] ${location} ${JSON.stringify(block.text)}${block.truncated ? " (excerpt)" : ""}${hint}`;
      });
      if (rows.length === 0) rows.push(input.find === undefined ? (input.page === undefined ? "No selectable text in the document." : `No selectable text on page ${input.page}.`) : "No matching blocks.");
      if (next !== undefined) rows.push(`Continue with from=${next}${input.find === undefined ? "" : ` and find=${JSON.stringify(input.find)}`}.`);
      return { value: { blocks, next }, summary: rows.join("\n") };
    }
  };
}
