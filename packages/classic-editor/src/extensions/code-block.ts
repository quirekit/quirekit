import type {} from "@quirekit/classic-revision-contract";
import type { QuireAnyExtension } from "@quirekit/core";
import { CodeBlock } from "@quirekit/starter-kit";

/** Marks of tracked changes, the only marks a code block takes. */
const revisionMarks = ["wordRevision", "wordFormatRevision"];

/** Code block whose text, like a paragraph's, carries tracked changes; other formatting stays out. */
export const ClassicEditorCodeBlock = CodeBlock.extend({
  /** @returns The tracked-change marks the editor has, none where revisions are not installed. */
  marks() {
    const extensions = (this as { readonly extensions?: readonly QuireAnyExtension[] }).extensions ?? [];
    const names = new Set(extensions.map(extension => extension.name));
    return revisionMarks.filter(name => names.has(name)).join(" ");
  },

  /**
   * Its text and paragraph mark are recorded as a paragraph's. It has none of the paragraph properties that keep a
   * former value, and its language has no place in Word: changing it takes effect with a notice.
   *
   * @returns The code block as a paragraph.
   */
  addWordRevisionSockets() {
    return { properties: [{ of: "paragraph" as const, nodes: [this.name], fields: [] }] };
  }
});
