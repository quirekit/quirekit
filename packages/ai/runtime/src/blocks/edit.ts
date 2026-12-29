import { Type } from "typebox";
import { v4 as uuidv4 } from "uuid";
import { QuireDocumentSdkError } from "../document-sdk/error";
import type { createDocumentApproval } from "../document-sdk/approval";
import type { QuireDocumentSdkEnginePorts } from "../document-sdk/shell";
import type { QuireDocumentTextPiece } from "../document-sdk/types";
import type { QuireDocumentTool } from "../document-tools";
import { draftParagraphs, insertOperation } from "./draft";
import { blockId } from "./read";
import type { QuireAiBlockDocument, QuireAiBlockRequest, QuireAiBlockSdkOptions, QuireAiBlockSnapshot } from "./types";

const singleLine = "^[^\\r\\n\\u2028\\u2029]*$";
const replacement = Type.String({ pattern: singleLine, maxLength: 8_000, description: "Literal single-line text, or empty to remove the text." });
const replacements = [
  Type.Object({ op: Type.Literal("replace_selection"), text: replacement }, { additionalProperties: false }),
  Type.Object({
    op: Type.Literal("replace_text"), block: blockId,
    find: Type.String({ minLength: 1, maxLength: 8_000, description: "Exact original text from this block." }),
    replace: replacement,
    occurrence: Type.Optional(Type.Integer({ minimum: 1, description: "One-based occurrence, required when the original text is repeated." }))
  }, { additionalProperties: false })
] as const;

/** @param drafts - Whether this host can commit a structured draft.
 * @returns One operation supported by the active editor. */
function editParameters(drafts: boolean) {
  const operation = drafts ? Type.Union([...replacements, insertOperation]) : Type.Union([...replacements]);
  return Type.Object({ operations: Type.Array(operation, { minItems: 1, maxItems: 1 }) }, { additionalProperties: false });
}

/**
 * Locates one exact occurrence without replacing a repeated phrase by accident.
 * @param text - Native block content.
 * @param find - Nonempty original text.
 * @param occurrence - One-based choice, or omitted for a unique search.
 * @returns Starting UTF-16 offset.
 */
function findReplacement(text: string, find: string, occurrence: number | undefined): number {
  let from = text.indexOf(find);
  for (let index = 1; from >= 0 && index < (occurrence ?? 1); index++) from = text.indexOf(find, from + find.length);
  if (from < 0) throw new QuireDocumentSdkError("text-not-found", "The exact text occurrence was not found in this block.");
  if (occurrence === undefined && text.indexOf(find, from + find.length) >= 0) {
    throw new QuireDocumentSdkError("ambiguous-target", "The text repeats in this block. Include more context in find or specify its occurrence.");
  }
  return from;
}

/**
 * Creates one core editing tool over a native block replacement command.
 * @param document - Native editor port.
 * @param options - Document identity and authorization.
 * @param ports - SDK event and receipt ports.
 * @param previews - Detached review lifecycle.
 * @param read - Current snapshot.
 * @param request - Private request state.
 * @returns Validated editing tool.
 */
export function createBlockEditTool(document: QuireAiBlockDocument, options: QuireAiBlockSdkOptions, ports: QuireDocumentSdkEnginePorts,
  previews: ReturnType<typeof createDocumentApproval>, read: () => QuireAiBlockSnapshot,
  request: (id?: string) => QuireAiBlockRequest): QuireDocumentTool<ReturnType<typeof editParameters>> {
  /**
   * @param id - Captured request.
   * @param revision - Proposed source revision.
   * @param reviewed - Whether the user already approved this exact candidate.
   * @returns Current write policy.
   */
  function authorize(id: string | undefined, revision: string, reviewed = false) {
    if (!document.isOpen()) throw new QuireDocumentSdkError("disposed", "The document was closed.");
    const policy = options.authorizeWrite?.(id) ?? "approve";
    if (!document.isEditable() || policy === "deny" || options.authorizeRead?.("document_edit") === false) {
      throw new QuireDocumentSdkError("permission-denied", "This document does not currently allow AI edits.");
    }
    if (document.revision() !== revision) {
      if (reviewed) throw new QuireDocumentSdkError("stale-preview", "The document changed during review. The proposed edit was not applied. Tell the user it was not applied.");
      throw new QuireDocumentSdkError("stale-target", "The document changed. Read it again before editing, or ask the user to reselect the passage.");
    }
    return policy;
  }

  return {
    name: "document_edit", label: "Edit Document", effect: "write", parameters: editParameters(!!document.insertDraft),
    description: "Replace text in a single editable block. For the original nonempty selection within one block use replace_selection. To address another block first read it, then use replace_text with its id and exact original text. A write may require review." +
      (document.insertDraft ? " When asked to draft in a blank document, read it first. On a block marked for insert, use insert once. For a formal notice use title (标题), recipient (主送), paragraphs (正文 only), issuer (落款单位) and date (成文日期). Each field creates its own formatted paragraph. Never repeat these fields in paragraphs or invent an issuer, date or reference number." : ""),
    async execute(input, context) {
      context.signal.throwIfAborted();
      const operation = input.operations[0]!;
      const usesSelection = operation.op === "replace_selection";
      const targetRequest = request(context.requestId);
      const snapshot = read();
      const selected = targetRequest.selected;
      const target = usesSelection
        ? (selected === undefined ? undefined : snapshot.byKey.get(selected.key)) : snapshot.byId.get(operation.block);
      const revision = usesSelection ? selected?.revision : snapshot.observed.has(operation.block) ? snapshot.revision : undefined;
      if (target === undefined || revision === undefined) {
        throw new QuireDocumentSdkError("unknown-target", usesSelection
          ? "The request needs a nonempty selection within one editable text block."
          : "Read the exact target block with document_read before editing it.");
      }
      const policy = authorize(context.requestId, revision);
      if (!target.writable) throw new QuireDocumentSdkError("target-locked", "This text block is not editable by the assistant.");

      // Drafts have no original quotation. Bind them to the blank body the user had when sending the turn.
      const paragraphs = operation.op === "insert"
        ? draftParagraphs(operation, target, snapshot, targetRequest.identity.documentRevision) : undefined;
      const from = usesSelection ? selected!.from : operation.op === "insert" ? 0 : findReplacement(target.text, operation.find, operation.occurrence);
      const to = usesSelection ? selected!.to : operation.op === "insert" ? 0 : from + operation.find.length;
      const text = usesSelection ? operation.text : operation.op === "insert" ? paragraphs!.map(item => item.text).join("\n") : operation.replace;
      if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|\p{Surrogate}/u.test(text)) {
        throw new QuireDocumentSdkError("invalid-text", "Use valid plain text without unsupported control characters.");
      }
      const before = target.text.slice(from, to);
      if (before === text) return { value: { applied: false }, summary: "The requested text is already present. No change was needed." };
      const capabilityId = paragraphs ? "quire.ai.block.insert" : "quire.ai.block.replace-text";
      const ref = { kind: "text", id: target.id };

      /** @returns Native write result whose revision matches the recorded receipt. */
      const apply = () => {
        const reviewed = policy === "approve";
        // Revalidate at the write boundary, since review can outlive the current source or permissions.
        context.signal.throwIfAborted();
        authorize(context.requestId, revision, reviewed);
        const changed = paragraphs ? document.insertDraft?.({ key: target.key, revision, paragraphs })
          : document.replace({ key: target.key, from, to, text, revision });
        if (!changed) {
          // Native input can commit a user's draft and advance the revision during the replacement attempt.
          authorize(context.requestId, revision, reviewed);
          throw new QuireDocumentSdkError("command-rejected", "The editor could not apply the text to this block. No AI change was made.");
        }
        const documentRevision = document.revision();
        ports.receipt({ toolCallId: context.callId, capabilityId, target: ref, mode: "direct", sourceDocumentRevision: revision, documentRevision });
        const summary = paragraphs ? `Inserted ${paragraphs.length} paragraphs into the blank document.`
          : `Replaced ${JSON.stringify(before)} with ${JSON.stringify(text)}.`;
        return { value: { applied: true, documentRevision }, summary };
      };
      if (policy === "direct") return apply();

      const prefix = target.text.slice(0, from);
      const suffix = target.text.slice(to);
      const sourceText = target.text;
      const candidateText = prefix + text + suffix;
      const pieces: readonly QuireDocumentTextPiece[] = [
        { kind: "same", text: prefix }, { kind: "removed", text: before }, { kind: "inserted", text }, { kind: "same", text: suffix }
      ];
      return (await previews.request({ id: uuidv4(), operationId: context.callId, documentId: options.documentId,
        capabilityId, target: ref, sourceDocumentRevision: revision, sourceDocument: sourceText, candidateDocument: candidateText,
        sourceText, candidateText, formatOnly: false,
        changes: [{ kind: "edited", excerpt: before, formats: [], text: pieces.filter(piece => piece.text.length > 0) }] }, context.signal, apply))
        ?? { value: { applied: false }, summary: "The user declined the proposed change. The document is unchanged. Do not retry." };
    }
  };
}
