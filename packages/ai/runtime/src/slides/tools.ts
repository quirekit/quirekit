import { Type, type TSchema } from "typebox";
import { QuireDocumentSdkError } from "../document-sdk/error";
import type { QuireAiSlidesCommandInfo } from "@quirekit/ai-contract";
import type { QuireDocumentTool } from "../document-tools";
import { briefQuireAiSchema } from "../manager/edit/brief";
import { quireAiReplyLanguageNote } from "../manager/edit/settle";
import { planQuireAiSlidesEdit } from "./edit/plan";
import type { QuireAiSlidesWriter } from "./review";
import { createQuireAiSlidesEditOperation, createQuireAiSlidesEditParameters, quireAiSlidesEditOperationLimit, type QuireAiSlidesEditParameters } from "./edit/schema";
import type { QuireAiSlidesDocument, QuireAiSlidesSnapshot } from "./types";
import { renderQuireAiSlidesView, type QuireAiSlidesIdentity } from "./view/view";
import { renderSlideReview } from "./view/preflight";
import { renderSlideUpdates } from "./view/updates";

const readParameters = Type.Object({
  textOnly: Type.Optional(Type.Boolean({ description: "For summaries: text, tables, chart values and notes without objects or geometry. Omit for edits, animation or review." })),
  review: Type.Optional(Type.Boolean({ description: "Check this range for content, layout, consistency and PPTX issues. Return exceptions only." })),
  from: Type.Optional(Type.String({ pattern: "^s[0-9]+$", description: "Slide id to start at, from the index or the previous read." })),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, description: "Maximum slides to list; default 60." }))
}, { additionalProperties: false });

const helpParameters = Type.Object({
  names: Type.Array(Type.String({ minLength: 1 }), { minItems: 1, maxItems: 20, description: "Operation or command names as document_edit lists them." })
}, { additionalProperties: false });

/**
 * Creates `document_read`: the deck slide by slide, each shape with its id, role, frame and content.
 * @param document - Slide document port.
 * @param identity - Id table.
 * @returns Read-only tool.
 */
export function createQuireAiSlidesReadTool(document: QuireAiSlidesDocument, identity: QuireAiSlidesIdentity): QuireDocumentTool<typeof readParameters> {
  return Object.freeze({
    name: "document_read",
    label: "Read Deck",
    description: [
      "Read missing slides by id. For one page use {from:'s3',limit:1}. Continue a range with the returned from id.",
      "Each [s2] Slide 2 lists [b5] role @x,y width×height cm and text in reading order, with repeated items [u1.2], boxes and their contents, then shared furniture.",
      "Indented lines are paragraphs, | separates table cells, charts list categories and series, and notes are for the speaker. Set from to expand drawing parts."
    ].join(" "),
    parameters: readParameters,
    effect: "read" as const,
    async execute(input, context) {
      context.signal.throwIfAborted();
      if (input.textOnly && input.review) throw new QuireDocumentSdkError("invalid-input", "Choose textOnly or review, not both.");
      if (!document.isOpen()) throw new Error("The document is closed.");
      if (!input.textOnly) await document.settle?.();
      const snapshot = document.read();
      let view;
      try {
        view = input.review ? renderSlideReview(document, snapshot, identity, input) : renderQuireAiSlidesView(snapshot, identity, {
          from: input.from, limit: input.limit, textOnly: input.textOnly, details: input.from !== undefined, header: input.from === undefined
        });
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        const text = `${error.message} Use a slide id from the current index or read without from to refresh the list.`;
        return { value: { text, listed: 0, total: snapshot.slides.length }, summary: text };
      }
      const mode = input.review ? "review=true, " : input.textOnly ? "textOnly=true, " : "";
      const footer = view.next === undefined ? "" : `\n(${view.listed} of ${view.total} slides; continue with ${mode}from="${view.next}")`;
      return { value: view, summary: `${view.text}${footer}` };
    }
  } satisfies QuireDocumentTool<typeof readParameters>);
}

/** Result value of `document_edit`. */
export interface QuireAiSlidesEditResult {
  /** Whether anything was written. */
  readonly applied: boolean;
  /** Operations applied and failed. */
  readonly edit: { readonly applied: number; readonly failed: readonly { readonly operation: number; readonly message: string }[]; readonly unprocessed: number };
}

/**
 * Creates `document_edit`: one call is one undoable transaction, and each operation is settled on its own.
 * @param document - Slide document port.
 * @param identity - Id table.
 * @param writer - Policy-checked writer.
 * @returns Write tool.
 */
export function createQuireAiSlidesEditTool(document: QuireAiSlidesDocument, identity: QuireAiSlidesIdentity, writer: QuireAiSlidesWriter): QuireDocumentTool<QuireAiSlidesEditParameters, QuireAiSlidesEditResult> {
  const commands = offeredCommands(document);
  const operation = createQuireAiSlidesEditOperation(commands);
  return Object.freeze({
    name: "document_edit",
    label: "Edit Deck",
    description: [
      "Changes the presentation by slide and shape id. All operations of a call are one undo step; an operation that fails is reported alone and the rest still apply.",
      "replace: new text of a whole text shape; replace_text: exact text inside a text shape; replace_all: every occurrence in all text shapes; move: a slide to a position counted from 1; delete: slides (s…), shapes (b…), a unit of items (u…) with the lines joining them, or one item (u….n).",
      "Each line of text is one paragraph; formatting of the text you keep stays as it is. Lengths are centimetres from the slide's top-left corner; rows, columns and positions count from 1.",
      "Slides an operation adds take the next free ids in the order they are added (s6, s7… after s5), and later operations of the same call may already name them by those ids.",
      `At most ${quireAiSlidesEditOperationLimit} operations per call. Returns changed pages, edited text or animation summaries. Retry only failures.`
    ].join(" ") + describeCatalog(commands),
    parameters: createQuireAiSlidesEditParameters(commands),
    effect: "write" as const,
    async execute(input, context) {
      context.signal.throwIfAborted();
      const operations = input.operations.slice(0, quireAiSlidesEditOperationLimit);
      const unprocessed = input.operations.length - operations.length;
      const snapshot = document.read();
      const plan = planQuireAiSlidesEdit(operations, { snapshot, identity, commands, operation });
      const failures = [...plan.failures];
      const view = () => renderQuireAiSlidesView(document.read(), identity).text;
      const outcomes = plan.steps.length === 0 ? []
        : writer.write(plan.steps.map(item => ({ step: item.step, change: { kind: "edited" as const, section: slideTitle(snapshot, item.slide), excerpt: item.excerpt, formats: [] } })),
          { requestId: context.requestId ?? null, operationId: context.callId }, view);
      let wrote = false;
      const settled = new Set(failures.map(failure => failure.source));
      plan.steps.forEach((item, index) => {
        const outcome = outcomes[index];
        if (outcome === undefined) return;
        if (!outcome.ok) {
          if (!settled.has(item.source)) failures.push({ source: item.source, message: `Operation ${item.source + 1}: the editor refused it: ${outcome.reason}` });
          settled.add(item.source);
        } else if (outcome.changed) {
          wrote = true;
        }
      });
      failures.sort((a, b) => a.source - b.source);
      const applied = operations.length - new Set(failures.map(failure => failure.source)).size;
      const edit = { applied, failed: failures.map(failure => ({ operation: failure.source + 1, message: failure.message })), unprocessed };
      const lines = [failures.length === 0 ? `Applied ${applied} operation(s).` : `Applied ${applied} of ${operations.length} operations.`];
      if (failures.length > 0) lines.push("Failed — send only these again, with corrected values:", ...failures.slice(0, 20).map(failure => `- ${failure.message}`));
      if (plan.empty.length > 0) lines.push(`Operation(s) ${plan.empty.map(index => index + 1).join(", ")} found nothing to change.`);
      if (unprocessed > 0) lines.push(`${unprocessed} operation(s) past the limit were not processed; send them in another call.`);
      if (!wrote) {
        const nothing = failures.length === 0 ? "Nothing needed to change: the deck already has this content. Do not send it again; tell the user it was already so." : lines.join("\n");
        return { value: { applied: false, edit }, summary: `${nothing}\n${quireAiReplyLanguageNote}` };
      }
      // Slides added in this call take ids in the order they were added, the ids later operations may already have used.
      for (const outcome of outcomes) if (outcome.ok) for (const key of outcome.created ?? []) identity.slide(key);
      await document.settle?.();
      const updated = renderSlideUpdates(snapshot, document.read(), identity, plan.steps, outcomes, document);
      return { value: { applied: true, edit }, summary: `${lines.join("\n")}\nUpdated slides:\n${updated}\n${quireAiReplyLanguageNote}` };
    }
  } satisfies QuireDocumentTool<QuireAiSlidesEditParameters, QuireAiSlidesEditResult>);
}

/**
 * Creates `document_help`: the full parameters of operations and commands by name.
 * @param document - Slide document port.
 * @returns Read-only reference tool.
 */
export function createQuireAiSlidesHelpTool(document: QuireAiSlidesDocument): QuireDocumentTool<typeof helpParameters, string> {
  return Object.freeze({
    name: "document_help",
    label: "Editing Reference",
    description: "Returns the full parameters, with explanations, of document_edit operations and commands by name. Use it before a command whose brief signature is not enough.",
    parameters: helpParameters,
    effect: "read" as const,
    async execute(input) {
      const commands = offeredCommands(document);
      const branches = createQuireAiSlidesEditOperation(commands).anyOf as readonly TSchema[];
      const byName = new Map(branches.map(branch => [String((branch as { properties: { op: { const: unknown } } }).properties.op.const), branch]));
      const found: string[] = [];
      const unknown: string[] = [];
      for (const name of new Set(input.names)) {
        const branch = byName.get(name);
        if (branch === undefined) { unknown.push(name); continue; }
        const description = commands.get(name)?.description;
        const signature = briefQuireAiSchema(branch, { depth: 6, comments: true, reuseObjects: true });
        found.push(`${name}${description === undefined ? "" : ` — ${description}`}\n${signature}`);
      }
      const missing = unknown.length === 0 ? [] : [`Unknown: ${unknown.join(", ")}. Known names: ${[...byName.keys()].join(", ")}.`];
      const text = [...found, ...missing].join("\n\n");
      return { value: text, summary: text };
    }
  } satisfies QuireDocumentTool<typeof helpParameters, string>);
}

/**
 * @param document - Slide document port.
 * @returns Commands offered for editing; read-only ones are left out.
 */
export function offeredCommands(document: QuireAiSlidesDocument): Map<string, QuireAiSlidesCommandInfo> {
  return new Map([...document.commands()].filter(([, info]) => info.risk !== "read"));
}

/**
 * @param commands - Described commands.
 * @returns Catalog appended to the tool description, grouped by category.
 */
function describeCatalog(commands: ReadonlyMap<string, QuireAiSlidesCommandInfo>): string {
  if (commands.size === 0) return "";
  const groups = new Map<string, string[]>();
  for (const [name, info] of commands) {
    const target = info.target === undefined || info.target === "document" ? "" : ` (${info.target === "slide" ? "slide" : info.group ? "block or unit" : "block"})`;
    const params = info.params === undefined ? "" : ` params ${briefQuireAiSchema(info.params, { depth: 2, comments: false, values: 8, merge: true })}`;
    const category = info.category ?? "other";
    groups.set(category, [...(groups.get(category) ?? []), `- ${name}${target}:${params} — ${info.description}`]);
  }
  return `\nCommands (as operations: {op: name, slide or block as the target needs, params}; document_help explains each in full):\n${[...groups].map(([category, lines]) => `${category}:\n${lines.join("\n")}`).join("\n")}`;
}

/**
 * @param snapshot - Deck.
 * @param key - Slide key.
 * @returns Review section title, such as "幻灯片 2".
 */
function slideTitle(snapshot: QuireAiSlidesSnapshot, key: string): string {
  const index = snapshot.slides.findIndex(slide => slide.key === key);
  return index < 0 ? "演示文稿" : `幻灯片 ${index + 1}`;
}
