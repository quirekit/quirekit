import { createDefaultWordParagraphStyleRegistry } from "@quirekit/classic-styles-model";
import { EditorState, Schema, TextSelection } from "@quirekit/pm";
import { describe, expect, it } from "vitest";
import { readWordNumberingParagraphSelectionContext } from "./query";

const schema = new Schema({ nodes: {
  doc: { content: "paragraph+", attrs: { wordStyleRegistry: { default: null }, wordNumberingRegistry: { default: null } } },
  paragraph: { content: "text*", attrs: { wordParagraph: { default: null }, wordNumbering: { default: null } } },
  text: {}
} });

describe("Word numbering paragraph selection context", () => {
  it("shows the indents a paragraph takes from its style, as the ruler and panel need", () => {
    const base = createDefaultWordParagraphStyleRegistry();
    const indentation = { start: { value: 420, unit: "dxa" }, end: null, firstLine: { value: 200, unit: "character" } } as const;
    const registry = { ...base, styles: { ...base.styles, Normal: { ...base.styles.Normal!,
      paragraph: { ...base.styles.Normal!.paragraph, indentation } } } };
    const doc = schema.node("doc", { wordStyleRegistry: registry }, [schema.node("paragraph", null, [schema.text("Body")])]);
    const state = EditorState.create({ doc, selection: TextSelection.create(doc, 1) });
    const context = readWordNumberingParagraphSelectionContext(state);
    expect(context?.formatting.indentation).toEqual(indentation);
    expect(context?.indentation.startTwips).toBe(420);
  });
});
