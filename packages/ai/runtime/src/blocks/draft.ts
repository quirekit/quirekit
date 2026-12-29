import { Type, type Static } from "typebox";
import { QuireDocumentSdkError } from "../document-sdk/error";
import { blockId } from "./read";
import type { QuireAiBlockSnapshot, QuireAiDraftParagraph, QuireAiIndexedBlock } from "./types";

const line = Type.String({ minLength: 1, maxLength: 8_000, pattern: "^[^\\r\\n\\u2028\\u2029]*$" });

/** Native blank-body insertion within the existing block edit protocol. */
export const insertOperation = Type.Object({
  op: Type.Literal("insert"),
  block: blockId,
  title: Type.Optional(line),
  recipient: Type.Optional(Type.String({ ...line, description: "Optional addressee line including punctuation." })),
  paragraphs: Type.Array(line, { minItems: 1, maxItems: 100, description: "Body paragraphs only, one plain string per paragraph." }),
  issuer: Type.Optional(Type.String({ ...line, description: "Issuing organization, only when supplied." })),
  date: Type.Optional(Type.String({ ...line, description: "Issue date as written, only when supplied." }))
}, { additionalProperties: false });

/**
 * Binds draft contents to the single observed blank of the original request.
 * @param operation - Validated insertion fields.
 * @param target - Native block the model read.
 * @param snapshot - Current canonical snapshot.
 * @param revision - Revision captured when the user sent their request.
 * @returns The exact paragraph sequence shared by preview and commit.
 */
export function draftParagraphs(operation: Static<typeof insertOperation>, target: QuireAiIndexedBlock,
  snapshot: QuireAiBlockSnapshot, revision: string): readonly QuireAiDraftParagraph[] {
  if (snapshot.revision !== revision) {
    throw new QuireDocumentSdkError("stale-target", "The document changed after the draft was requested. Ask before trying again.");
  }
  if (!target.draftable || target.text !== "" || snapshot.blocks.length !== 1) {
    throw new QuireDocumentSdkError("target-locked", "Insert requires a verified empty body. Existing content was left untouched.");
  }
  const result: QuireAiDraftParagraph[] = [];
  if (operation.title !== undefined) result.push({ role: "title", text: operation.title });
  if (operation.recipient !== undefined) result.push({ role: "recipient", text: operation.recipient });
  for (const text of operation.paragraphs) result.push({ role: "body", text });
  if (operation.issuer !== undefined) result.push({ role: "issuer", text: operation.issuer });
  if (operation.date !== undefined) result.push({ role: "date", text: operation.date });
  if (result.some(item => !item.text.trim()) || result.reduce((sum, item) => sum + item.text.length + 1, -1) > 8_000) {
    throw new QuireDocumentSdkError("invalid-text", "Use nonempty paragraphs with at most 8,000 characters in the entire draft.");
  }
  return result;
}
