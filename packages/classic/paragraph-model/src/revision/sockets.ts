import type { WordRevisionSockets } from "@quirekit/classic-revision-contract";
import { paragraphMarkFormatting, settleParagraphMarkFormat } from "./mark-format";

/** Paragraph attribute that keeps the Word paragraph properties. */
const ATTRIBUTE = "wordParagraph";

/**
 * Paragraph properties keep a former value under `before.value` (§17.13.5.29); what a paragraph keeps of its file
 * tells no formatting, and the text formatting of its mark is kept there too (§17.13.5.30).
 *
 * @param types - Paragraph types that carry the properties.
 * @returns Sockets for `addWordRevisionSockets()`.
 */
export function createWordParagraphRevisionSockets(types: readonly string[]): WordRevisionSockets {
  return {
    properties: [{ of: "paragraph", nodes: types, fields: [ATTRIBUTE], keys: { [ATTRIBUTE]: "value" } }],
    kept: ["preservation"],
    paragraphMarkFormat: { attribute: ATTRIBUTE, current: paragraphMarkFormatting, settle: settleParagraphMarkFormat }
  };
}
