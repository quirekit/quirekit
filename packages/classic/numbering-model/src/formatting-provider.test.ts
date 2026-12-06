import { createEditor } from "@quirekit/core";
import { Formatting } from "@quirekit/extensions";
import { StarterKit } from "@quirekit/starter-kit";
import { WordParagraph } from "@quirekit/classic-paragraph-model";
import { describe, expect, it } from "vitest";
import { WordNumbering } from "./extension";

describe("Word numbering formatting provider", () => {
  it("copies and clears flat numbering only for paragraph targets", () => {
    const editor = createEditor({
      extensions: [StarterKit, WordParagraph, WordNumbering, Formatting],
      content: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            attrs: {
              wordNumbering: {
                numId: "source-list",
                level: 2,
                startOverride: null,
                task: null
              }
            },
            content: [{ type: "text", text: "Source" }]
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Target" }]
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Second" }]
          }
        ]
      }
    });

    expect(editor.commands.setTextSelection({ from: 1, to: 7 })).toBe(true);
    expect(editor.commands.copyFormatting()).toBe(true);
    expect(editor.commands.setTextSelection({ from: 9, to: 23 })).toBe(true);
    expect(editor.commands.pasteFormatting()).toBe(true);
    expect(editor.state.doc.child(1).attrs.wordNumbering).toEqual({
      numId: "source-list",
      level: 2,
      startOverride: null,
      task: null
    });
    expect(editor.state.doc.child(2).attrs.wordNumbering).toEqual({
      numId: "source-list",
      level: 2,
      startOverride: null,
      task: null
    });
    expect(editor.commands.clearFormatting()).toBe(true);
    expect(editor.state.doc.child(1).attrs.wordNumbering).toBeNull();
    expect(editor.state.doc.child(2).attrs.wordNumbering).toBeNull();
    editor.destroy();
  });

  it("removes direct numbering and keeps the style on a Ctrl+Q reset", () => {
    const editor = createEditor({
      extensions: [StarterKit, WordParagraph, WordNumbering, Formatting],
      content: {
        type: "doc",
        content: [{
          type: "paragraph",
          attrs: {
            wordParagraph: { styleId: "Heading1", alignment: "center" },
            wordNumbering: { numId: "1", level: 0, startOverride: null, task: null }
          },
          content: [{ type: "text", text: "Heading" }]
        }]
      }
    });

    expect(editor.commands.setTextSelection({ from: 2, to: 4 })).toBe(true);
    expect(editor.commands.resetParagraphFormatting()).toBe(true);
    const paragraph = editor.state.doc.child(0);
    expect(paragraph.attrs.wordNumbering).toBeNull();
    expect(paragraph.attrs.wordParagraph.styleId).toBe("Heading1");
    expect(paragraph.attrs.wordParagraph.alignment ?? null).toBeNull();
    editor.destroy();
  });
});
