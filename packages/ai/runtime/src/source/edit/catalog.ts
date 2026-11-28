import { briefQuireAiSchema } from "../../manager/edit/brief";
import type { QuireAiSourceCommandDescriptor } from "@quirekit/ai-contract";
import type { QuireAiSourceDocument } from "../types";

/**
 * Catalogs appended to the `document_edit` description: described commands, block constructs and fenced figures.
 * @param commands - Described commands offered to the model.
 * @param document - Source document port.
 * @returns Text appended to the tool description.
 */
export function describeQuireAiSourceCatalogs(commands: ReadonlyMap<string, QuireAiSourceCommandDescriptor>, document: QuireAiSourceDocument): string {
  return describeCatalog(commands) + describeSyntax(document) + describeFigures(document);
}

/**
 * @param commands - Described commands.
 * @returns Catalog appended to the tool description, grouped by category.
 */
function describeCatalog(commands: ReadonlyMap<string, QuireAiSourceCommandDescriptor>): string {
  if (commands.size === 0) return "";
  const groups = new Map<string, string[]>();
  for (const [name, descriptor] of commands) {
    const target = descriptor.target === undefined || descriptor.target === "document" ? "" : ` (${descriptor.target})`;
    const params = descriptor.params === undefined ? "" : ` params ${briefQuireAiSchema(descriptor.params, { depth: 2, comments: false, values: 8, merge: true })}`;
    const category = descriptor.category ?? "other";
    groups.set(category, [...(groups.get(category) ?? []), `- ${name}${target}:${params} — ${descriptor.description}`]);
  }
  return `\nCommands (as operations: {op: name, block?/text?/annotation? as the target needs, params}; document_help explains each in full):\n${[...groups].map(([category, lines]) => `${category}:\n${lines.join("\n")}`).join("\n")}`;
}

/**
 * @param document - Source document port.
 * @returns Catalog of block constructs beyond CommonMark, appended to the tool description.
 */
function describeSyntax(document: QuireAiSourceDocument): string {
  const lines = document.capabilities().flatMap(fact => fact.kind === "source-block" ? fact.syntax ?? [] : [])
    .map(item => `- ${item.name}: ${item.description}\n${item.example.split("\n").map(line => line === "" ? "" : `    ${line}`).join("\n")}`);
  if (lines.length === 0) return "";
  return `\nBlocks beyond plain Markdown, written as source in insert or replace like any block:\n${lines.join("\n")}`;
}

/**
 * @param document - Source document port.
 * @returns Catalog of figures the model may write as fenced code, appended to the tool description.
 */
function describeFigures(document: QuireAiSourceDocument): string {
  const lines = document.capabilities().flatMap(fact => fact.kind === "source-block" ? fact.authoring ?? [] : [])
    .map(item => `- \`\`\`${item.fence}: ${item.description}`);
  if (lines.length === 0) return "";
  return `\nFigures written as fenced code blocks (insert or replace them like any block; each is rendered and checked before it is written):\n${lines.join("\n")}`;
}
