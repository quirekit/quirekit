import type {} from "@quirekit/ai-contract";
import type {} from "@quirekit/classic-revision-contract";
import { Node } from "@quirekit/core";

/** Word run-level column boundary; a page break when no later column exists. */
export const WordColumnBreak = Node.create({
  name: "wordColumnBreak",
  priority: 1100,
  inline: true,
  group: "inline",
  selectable: false,
  atom: true,
  /** @param extension - Schema owner. @returns Neutral inline flow contract. */
  extendNodeSchema(extension) {
    return extension.name === "wordColumnBreak" ? { quireInlineBreak: "column" } : null;
  },
  /** @returns Explicit HTML identity, distinct from ordinary line and page breaks. */
  parseHTML() { return [{ tag: "br[data-quirekit-column-break]" }]; },
  /** @returns Portable HTML representation of an authored column break. */
  renderHTML() { return ["br", { "data-quirekit-column-break": "", style: "break-after:column" }]; },
  /** @returns Plain-text line representation. */
  renderText() { return "\n"; },
  /** @returns Explicit HTML in Markdown, which has no column-break token. */
  renderMarkdown() { return '<br data-quirekit-column-break style="break-after:column">'; },
  /** @returns How the AI document view shows the break. */
  addAiCapabilities() {
    return [{ kind: "block" as const, node: this.name, label: () => "分栏符" }];
  },
  /** @returns The break is inserted and deleted whole, as the run content it is. */
  addWordRevisionSockets() {
    return { content: { wordColumnBreak: { landing: "whole", clause: "17.3.3.1, 17.13.5.14" } } };
  },
  /** @returns Word's column-break shortcut. */
  addKeyboardShortcuts() {
    return { "Mod-Shift-Enter": () => {
      if (!this.editor) return false;
      this.editor.commands.insertWordColumnBreak();
      return true;
    } };
  }
});
