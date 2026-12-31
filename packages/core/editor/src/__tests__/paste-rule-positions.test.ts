import { describe, expect, it } from "vitest";
import {
  createEditor,
  Extension,
  Mark,
  markPasteRule,
  Node,
  textPasteRule,
  type QuireEditor,
  type QuireJSONContent
} from "../index";

/** Marks and inline nodes of the test schema, each with a Markdown-like paste rule. */
const extensions = [
  Node.create({ name: "paragraph", group: "block", content: "inline*" }),
  Node.create({ name: "codeBlock", group: "block", content: "text*", code: true, marks: "" }),
  Node.create({ name: "image", group: "inline", inline: true, atom: true }),
  Node.create({ name: "hardBreak", group: "inline", inline: true }),
  Node.create({ name: "chip", group: "inline", inline: true, content: "text*" }),
  Mark.create({ name: "italic", addPasteRules() { return [markPasteRule({ find: /(?:^|\s)(\*(?!\s+\*)((?:[^*]+))\*(?!\s+\*))/g, type: this.name })]; } }),
  Mark.create({ name: "bold", addPasteRules() { return [markPasteRule({ find: /(?:^|\s)(\*\*(?!\s+\*\*)((?:[^*]+))\*\*(?!\s+\*\*))/g, type: this.name })]; } }),
  Mark.create({
    name: "link",
    addAttributes() { return { href: { default: null } }; },
    addPasteRules() {
      return [markPasteRule({ find: /https:\/\/\S+/g, type: this.name, getAttributes: match => ({ href: match[0] }) })];
    }
  }),
  Extension.create({ name: "dashes", addPasteRules() { return [textPasteRule({ find: /--/g, replace: "—" })]; } })
];

/** @returns An editor holding one empty paragraph. */
function emptyEditor(): QuireEditor {
  const editor = createEditor({ extensions });
  editor.setContent({ type: "doc", content: [{ type: "paragraph" }] });
  return editor;
}

/**
 * Pastes blocks into the empty paragraph as one paste transaction.
 * @param blocks - Pasted paragraphs.
 * @returns The document after the paste rules.
 */
function paste(blocks: QuireJSONContent[]): QuireJSONContent {
  const editor = emptyEditor();
  const nodes = blocks.map(block => editor.state.pm.schema.nodeFromJSON(block));
  editor.dispatchTransaction(editor.state.pm.tr.replaceWith(0, editor.state.pm.doc.content.size, nodes).setMeta("uiEvent", "paste"));
  return editor.state.pm.doc.toJSON() as QuireJSONContent;
}

/** @param text - Plain text. @param marks - Mark names. @returns A text node. */
function text(text: string, ...marks: string[]): QuireJSONContent {
  return marks.length ? { type: "text", text, marks: marks.map(type => ({ type })) } : { type: "text", text };
}

/** @param content - Inline content. @returns A paragraph. */
function paragraph(...content: QuireJSONContent[]): QuireJSONContent {
  return content.length ? { type: "paragraph", content } : { type: "paragraph" };
}

describe("paste rule positions", () => {
  it("marks the right words in the second and third pasted paragraphs", () => {
    expect(paste([paragraph(text("First line")), paragraph(text("Amendment * 202* here")), paragraph(text("a *word* and *more*"))])).toEqual({
      type: "doc",
      content: [
        paragraph(text("First line")),
        paragraph(text("Amendment "), text(" 202", "italic"), text(" here")),
        paragraph(text("a "), text("word", "italic"), text(" and "), text("more", "italic"))
      ]
    });
  });

  it("counts inline nodes before a match", () => {
    const image = { type: "image" };
    const lineBreak = { type: "hardBreak" };
    const chip = { type: "chip", content: [text("x")] };
    expect(paste([paragraph(text("intro")), paragraph(image, lineBreak, chip, text(" a **strong** b"))])).toEqual({
      type: "doc",
      content: [paragraph(text("intro")), paragraph(image, lineBreak, chip, text(" a "), text("strong", "bold"), text(" b"))]
    });
  });

  it("applies text and link rules after a paragraph boundary", () => {
    const result = paste([paragraph(text("one -- two")), paragraph(text("see https://quirekit.com now -- ok"))]);
    expect(result).toEqual({
      type: "doc",
      content: [
        paragraph(text("one — two")),
        paragraph(text("see "), { type: "text", text: "https://quirekit.com", marks: [{ type: "link", attrs: { href: "https://quirekit.com" } }] }, text(" now — ok"))
      ]
    });
  });

  it("leaves code blocks as pasted", () => {
    expect(paste([paragraph(text("x")), { type: "codeBlock", content: [text("let a = *b* -- c")] }])).toEqual({
      type: "doc",
      content: [paragraph(text("x")), { type: "codeBlock", content: [text("let a = *b* -- c")] }]
    });
  });

  it("runs rules over content inserted with applyPasteRules", () => {
    const editor = emptyEditor();
    editor.commands.insertContent([paragraph(text("top")), paragraph(text("an *apple* -- pie"))], { applyPasteRules: true });
    expect(editor.state.pm.doc.toJSON()).toEqual({
      type: "doc",
      content: [paragraph(text("top")), paragraph(text("an "), text("apple", "italic"), text(" — pie"))]
    });
  });
});
