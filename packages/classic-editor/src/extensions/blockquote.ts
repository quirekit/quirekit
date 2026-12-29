import type {} from "@quirekit/classic-revision-contract";
import { Blockquote } from "@quirekit/starter-kit";

/** Classic quotes: a quote around paragraphs is the Word paragraph property `quote`, kept as a wrapping node. */
export const ClassicEditorBlockquote = Blockquote.extend({
  /**
   * The paragraphs in a quote are recorded as any others; putting a quote around them or taking it away is a change of
   * their `quote` property, which a decision writes back by wrapping or lifting them.
   *
   * @returns The quote as a paragraph property kept as a node.
   */
  addWordRevisionSockets() {
    return {
      content: { blockquote: { landing: "inward", clause: "17.3.1.27" } },
      properties: [{
        of: "paragraph",
        nodes: "paragraphs",
        fields: ["quote"],
        asNode: { node: "blockquote", field: "quote", value: () => true, attrs: (value: unknown) => value === true ? {} : null, same: () => true }
      }]
    };
  }
});
