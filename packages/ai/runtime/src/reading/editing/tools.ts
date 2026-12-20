import { getCommandDescription } from "@quirekit/extension-authoring";
import { v4 as uuidv4 } from "uuid";
import { excerptBlock } from "../../blocks/snapshot";
import { QuireDocumentSdkError } from "../../document-sdk/error";
import { createPageLookTool } from "../../interaction/page-look";
import type { createDocumentApproval } from "../../document-sdk/approval";
import type { QuireDocumentSdkEnginePorts } from "../../document-sdk/shell";
import type { QuireDocumentTool } from "../../document-tools";
import { briefQuireAiSchema } from "../../manager/edit/brief";
import { pageEditParameters, pageHelpParameters, pageReadParameters, pageTextOperations } from "./parameters";
import type { QuireAiPageEditingSource, QuireAiPageTextCommand, QuireAiPageTextCommandDescriptor, QuireAiPageTextCommandName } from "./types";

/** @param source Captured fixed-page authority. @param documentId Shared document identity.
 * @param revision Captured revision. @param ports Event and receipt ports.
 * @param preview Shared review lifecycle. @param canEdit Current editor write policy.
 * @returns The reading, help and admitted writing tools for this request.
 */
export function createPageEditingTools(source: QuireAiPageEditingSource, documentId: string, revision: string,
  ports: QuireDocumentSdkEnginePorts, preview: ReturnType<typeof createDocumentApproval>, canEdit: () => boolean): readonly QuireDocumentTool[] {
  const pages = new Map<number, Promise<string>>();
  const readThrough = new Map<number, number>();
  // The registered implementation and its capability stay paired for the captured revision.
  const commands = new Map<QuireAiPageTextCommandName, QuireAiPageTextCommand>();
  for (const prepare of canEdit() ? source.commands ?? [] : []) {
    const descriptor = getCommandDescription<QuireAiPageTextCommandDescriptor>(prepare);
    if (descriptor && Object.hasOwn(pageTextOperations, descriptor.name)) commands.set(descriptor.name, prepare);
  }
  const names = [...commands.keys()];

  /** @param approved Whether a review has already been approved. */
  function assertCurrent(approved = false): void {
    if (!source.current()) throw new QuireDocumentSdkError(approved ? "stale-preview" : "stale-target",
      "The document revision changed. Read the current document before proposing another edit.");
  }

  const read: QuireDocumentTool<typeof pageReadParameters> = {
    name: "document_read", label: "Read Document", effect: "read", parameters: pageReadParameters,
    description: "Reads one physical page of the open document. With no page, reads the page captured when the request was sent. Use nextOffset to continue within a long page.",
    async execute(input, context) {
      assertCurrent();
      const page = (input.page ?? source.page + 1) - 1, offset = input.offset ?? 0;
      if (page >= source.pages) throw new QuireDocumentSdkError("invalid-input", `The document has ${source.pages} pages.`);
      const exposed = readThrough.get(page) ?? 0;
      if (offset > exposed) throw new QuireDocumentSdkError("invalid-input", "Start at the beginning of the page and use the returned continuation offset.");
      let pending = pages.get(page);
      if (!pending) {
        pending = source.readPage(page, context.signal);
        pages.set(page, pending);
        void pending.catch(() => { if (pages.get(page) === pending) pages.delete(page); });
      }
      const text = await pending;
      context.signal.throwIfAborted();
      assertCurrent();
      if (offset > text.length || /[\uDC00-\uDFFF]/u.test(text[offset] ?? "") && /[\uD800-\uDBFF]/u.test(text[offset - 1] ?? ""))
        throw new QuireDocumentSdkError("invalid-input", "Use a continuation offset returned for this page.");
      const segment = excerptBlock(text, offset, 8_000);
      readThrough.set(page, Math.max(readThrough.get(page) ?? 0, offset + segment.text.length));
      const nextPage = page + 1 < source.pages ? page + 2 : undefined;
      const summary = [`Page ${page + 1} of ${source.pages}`, JSON.stringify(segment.text),
        ...(segment.nextOffset === undefined ? [] : [`Continue this page at offset ${segment.nextOffset}.`])].join("\n");
      return { value: { page: page + 1, pages: source.pages, nextPage, ...segment }, summary };
    }
  };
  const help: QuireDocumentTool<typeof pageHelpParameters> = {
    name: "document_help", label: "Editing Reference", effect: "read", parameters: pageHelpParameters,
    description: "Returns full parameters and explanations for the available document_edit operations.",
    async execute(input) {
      assertCurrent();
      const available = canEdit() ? names : [];
      const details = available.length ? [...new Set(input.names)].map(name => {
        const operation = available.find(entry => entry === name);
        if (!operation) return `Unknown operation: ${name}. Available: ${available.join(", ")}.`;
        const { description, schema } = pageTextOperations[operation];
        return `${name} — ${description}\n${briefQuireAiSchema(schema, { depth: 6, comments: true })}`;
      }).join("\n\n") : "No writing operations are available in this source.";
      return { value: details, summary: details };
    }
  };
  const tools: QuireDocumentTool[] = [read, help];
  if (source.picturePage) tools.push(createPageLookTool(async (page, signal) => {
    assertCurrent();
    if (page >= source.pages) throw new QuireDocumentSdkError("invalid-input", `The document has ${source.pages} pages.`);
    const png = await source.picturePage!(page, signal);
    assertCurrent();
    return png;
  }));
  if (!names.length) return tools;

  const parameters = pageEditParameters(names);
  const edit: QuireDocumentTool<typeof parameters> = {
    name: "document_edit", label: "Edit Document", effect: "write", parameters,
    description: ["Propose one edit to native text on a physical page, using a quotation already returned by document_read. Every edit needs approval. Use document_help for full parameters.",
      ...names.map(name => `- ${name}: ${pageTextOperations[name].description}`)].join("\n"),
    async execute(input, context) {
      assertCurrent();
      if (!canEdit()) throw new QuireDocumentSdkError("permission-denied", "The editor cannot write to this document now.");
      const operation = input.operations[0]!;
      const { op, page: number, find, occurrence } = operation;
      const prepare = commands.get(op);
      if (!prepare) throw new QuireDocumentSdkError("invalid-input", `Unknown operation: ${op}. Available: ${names.join(", ")}.`);
      const inserting = operation.op === "insert_text_after";
      const replacement = inserting ? operation.text : operation.replace;
      const page = number - 1;
      const text = (await pages.get(page))?.slice(0, readThrough.get(page) ?? 0) ?? "";
      // Count occurrences only within the returned prefix so a repeated phrase
      // on an unread continuation cannot be authorized by one exposed match.
      let through = 0;
      for (let index = 0; index < (occurrence ?? 1); index++) {
        const start = text.indexOf(find, through);
        if (start < 0)
          throw new QuireDocumentSdkError("unknown-target", "Read the requested occurrence with document_read before changing it.");
        through = start + find.length;
      }
      if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|\p{Surrogate}/u.test(replacement))
        throw new QuireDocumentSdkError("invalid-text", "Use plain text without unsupported control characters.");
      if (!inserting && find === replacement) return { value: { applied: false }, summary: "The requested text is already present." };
      const after = inserting ? find + replacement : replacement;
      const candidate = await prepare({ page, quote: find, replacement, occurrence }, context.signal);
      assertCurrent();
      context.signal.throwIfAborted();
      if (candidate === "ambiguous") throw new QuireDocumentSdkError("ambiguous-target", "The text repeats on this page. Specify the one-based occurrence or use a more specific quotation.");
      if (candidate === "missing") throw new QuireDocumentSdkError("text-not-found", "This exact occurrence is unavailable on the page.");
      if (candidate === "protected") throw new QuireDocumentSdkError("target-locked", "This text is inside a protected page area. Leave it unchanged.");
      if (candidate === "unverified-edit") throw new QuireDocumentSdkError("command-rejected",
        "The editor found the original quotation on the requested page. It could not verify the proposed write in the existing PDF layout. Explain the layout limitation to the user. Do not retry the same edit.");
      if (candidate === "fixed-line") throw new QuireDocumentSdkError("fixed-layout-target",
        "The editor found the original quotation. The embedded line has insufficient space for this insertion. Explain the limit to the user and stop this edit.");
      if (!candidate || candidate.before !== find || candidate.after !== after)
        throw new QuireDocumentSdkError("target-locked", "The editor could not bind the original text at this location.");

      const capabilityId = `quire.ai.pages.${op.replaceAll("_", "-")}`;
      const target = { kind: "text", id: String(number), metadata: { page } };
      return await preview.request({ id: uuidv4(), operationId: context.callId, documentId, capabilityId,
        target, sourceDocumentRevision: revision, sourceDocument: { page, text: find }, candidateDocument: { page, text: after },
        sourceText: find, candidateText: after, formatOnly: false,
        changes: [{ kind: "edited", excerpt: find, section: source.pageLabel?.(page, occurrence) ??
          (occurrence === undefined ? `Page ${number}` : `Page ${number}, occurrence ${occurrence}`), formats: [],
          text: [{ kind: inserting ? "same" : "removed", text: find }, ...(replacement ? [{ kind: "inserted" as const, text: replacement }] : [])] }]
      }, context.signal, async () => {
        assertCurrent(true);
        if (!canEdit()) throw new QuireDocumentSdkError("permission-denied", "The editor cannot write to this document now.");
        const documentRevision = await candidate.apply(context.signal);
        if (!documentRevision || documentRevision === revision)
          throw new QuireDocumentSdkError("command-rejected", "The editor could not write at the reviewed location. Report the failure and do not retry the same edit.");
        ports.receipt({ toolCallId: context.callId, capabilityId, target, mode: "direct", sourceDocumentRevision: revision, documentRevision });
        return { value: { applied: true, page: number, documentRevision }, summary: inserting
          ? `Inserted text after the reviewed quotation on page ${number}.` : `Replaced the reviewed text on page ${number}.` };
      }) ?? { value: { applied: false }, summary: "The user declined the edit. Do not retry it." };
    }
  };
  return [...tools, edit];
}
