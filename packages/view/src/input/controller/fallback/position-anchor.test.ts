import { createEditor, Node, type QuireEditor, type QuireJSONContent } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it } from "vitest";
import { createQuireEditorInputController } from "../..";

/** An inline leaf that only marks a position, as the ends of a range do. */
const Marker = Node.create({
  name: "marker",
  inline: true,
  group: "inline",
  atom: true,
  selectable: false,
  /** @param extension - Schema owner. @returns The declaration that it only marks a position. */
  extendNodeSchema(extension) {
    return extension.name === "marker" ? { quirePositionAnchor: true } : null;
  },
  renderText() {
    return "";
  }
});

/** A marker in the content. */
const M: QuireJSONContent = { type: "marker" };

/** @param paragraphs - Content of each paragraph. @returns Editor with the marker and native keymaps. */
function fixture(...paragraphs: QuireJSONContent[][]): QuireEditor {
  return createEditor({ extensions: [StarterKit, Marker], content: {
    type: "doc", content: paragraphs.map(content => ({ type: "paragraph", content }))
  } });
}

/** @param text - Text. @returns A text node. */
const t = (text: string): QuireJSONContent => ({ type: "text", text });

/** @param doc - Document. @returns Its paragraphs, markers shown as `|`. */
function shown(doc: PMNode): string[] {
  const out: string[] = [];
  doc.forEach(paragraph => {
    let text = "";
    paragraph.forEach(child => { text += child.isText ? child.text : "|"; });
    out.push(text);
  });
  return out;
}

/** Ways a deletion arrives. */
const INPUTS = [
  ["keydown", (editor: QuireEditor, direction: "backward" | "forward") =>
    createQuireEditorInputController({ editor }).handleKeyDown({ key: direction === "backward" ? "Backspace" : "Delete" })],
  ["beforeinput", (editor: QuireEditor, direction: "backward" | "forward") =>
    createQuireEditorInputController({ editor }).handleBeforeInput({ inputType: direction === "backward" ? "deleteContentBackward" : "deleteContentForward" })]
] as const;

describe("deleting passes over anchors that only mark a position", () => {
  for (const [input, press] of INPUTS) {
    it(`deletes the character before the anchors and keeps them (${input})`, () => {
      const editor = fixture([t("甲"), M, M, t("乙")]);
      try {
        editor.commands.setTextSelection(4);
        expect(press(editor, "backward")).toEqual({ handled: true, docChanged: true });
        expect(shown(editor.state.pm.doc)).toEqual(["||乙"]);
      } finally { editor.destroy(); }
    });

    it(`deletes the character after the anchors and keeps them (${input})`, () => {
      const editor = fixture([t("甲"), M, M, t("乙")]);
      try {
        editor.commands.setTextSelection(2);
        expect(press(editor, "forward")).toEqual({ handled: true, docChanged: true });
        expect(shown(editor.state.pm.doc)).toEqual(["甲||"]);
      } finally { editor.destroy(); }
    });

    it(`joins the paragraph when only anchors stand before the caret (${input})`, () => {
      const editor = fixture([t("前")], [M, M, t("后")]);
      try {
        editor.commands.setTextSelection(6);
        expect(press(editor, "backward")).toEqual({ handled: true, docChanged: true });
        expect(shown(editor.state.pm.doc)).toEqual(["前||后"]);
        expect(editor.commands.undo()).toBe(true);
        expect(shown(editor.state.pm.doc)).toEqual(["前", "||后"]);
      } finally { editor.destroy(); }
    });

    it(`joins the next paragraph when only anchors stand after the caret (${input})`, () => {
      const editor = fixture([t("前"), M], [t("后")]);
      try {
        editor.commands.setTextSelection(2);
        expect(press(editor, "forward")).toEqual({ handled: true, docChanged: true });
        expect(shown(editor.state.pm.doc)).toEqual(["前|后"]);
      } finally { editor.destroy(); }
    });

    it(`deletes nothing before anchors at the start of the document (${input})`, () => {
      const editor = fixture([M, t("文")]);
      try {
        editor.commands.setTextSelection(2);
        press(editor, "backward");
        expect(shown(editor.state.pm.doc)).toEqual(["|文"]);
      } finally { editor.destroy(); }
    });
  }
});
