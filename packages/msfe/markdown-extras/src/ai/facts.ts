import type { QuireAiSourceCapability, QuireAiSourceSyntax } from "@quirekit/ai-contract";
import { checkTextFigure, readFigureBody } from "./check";

/** Mermaid figures: listed in the figure catalog and rendered before they are written. */
export const mermaidAiCapabilities: readonly QuireAiSourceCapability[] = [{
  kind: "source-block",
  names: ["FencedCode"],
  authoring: [{ fence: "mermaid", description: "Mermaid: sequence diagrams, state diagrams, timelines, Gantt charts, pie charts (pie) and line or bar charts (xychart-beta); simple flowcharts too." }],
  check: { languages: ["mermaid"], run: (block, ports) => checkTextFigure(String(block.attrs.language), readFigureBody(block.text), ports) }
}];

/** PlantUML and Graphviz figures: listed in the figure catalog and rendered before they are written. */
export const textDiagramAiCapabilities: readonly QuireAiSourceCapability[] = [{
  kind: "source-block",
  names: ["FencedCode"],
  authoring: [
    { fence: "plantuml", description: "PlantUML: UML class, component, deployment, activity and use case diagrams; start with @startuml and end with @enduml." },
    { fence: "dot", description: "Graphviz DOT: networks of relations and dependency graphs laid out automatically, written as digraph { a -> b }." }
  ],
  check: { languages: ["plantuml", "puml", "dot", "graphviz"], run: (block, ports) => checkTextFigure(String(block.attrs.language), readFigureBody(block.text), ports) }
}];

/** Container names that render as a collapsible block rather than a callout. */
const disclosureTypes = new Set(["details"]);

/**
 * Named containers listed in the core's block catalog.
 * @param types - Container names to describe; `details` is the collapsible block, the rest are callouts.
 * @returns Facts for `addAiCapabilities`.
 */
export function containerAiCapabilities(types: readonly string[]): readonly QuireAiSourceCapability[] {
  const callouts = types.filter(type => !disclosureTypes.has(type));
  const syntax: QuireAiSourceSyntax[] = [];
  if (callouts.length > 0) syntax.push({ name: "Callout", example: "::: warning Optional title\nBody Markdown: paragraphs, lists, code\n:::",
    description: `a boxed note set apart from the text; the type is one of ${callouts.join(", ")}. A container inside another uses more colons on the outer one (:::: … ::::).` });
  if (types.includes("details")) syntax.push({ name: "Collapsible block", example: "::: details Summary shown while collapsed\nBody shown when opened\n:::",
    description: "the title stays visible and the body opens on click; for optional detail, long output or answers to reveal." });
  return [{ kind: "source-block", names: ["CustomContainer"], syntax }];
}

/** Definition lists listed in the core's block catalog. */
export const definitionAiCapabilities: readonly QuireAiSourceCapability[] = [{
  kind: "source-block",
  names: ["DefinitionList"],
  syntax: [{ name: "Definition list", example: "Term\n: Its definition", description: "terms each followed by their definitions; for glossaries and parameter lists." }]
}];

/** Display math listed in the core's block catalog. */
export const mathAiCapabilities: readonly QuireAiSourceCapability[] = [{
  kind: "source-block",
  names: ["DisplayMath"],
  syntax: [{ name: "Formula", example: "$$\nE = mc^2\n$$", description: "a LaTeX formula on its own lines; write $x^2$ for math inside a sentence." }]
}];

/** Footnotes listed in the core's block catalog. */
export const footnoteAiCapabilities: readonly QuireAiSourceCapability[] = [{
  kind: "source-block",
  names: ["FootnoteDefinition"],
  syntax: [{ name: "Footnote", example: "Text with a note.[^1]\n\n[^1]: The note, listed at the end of the document.", description: "a reference in the text and its note as a separate block; for sources and asides." }]
}];
