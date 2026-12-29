// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { Node, QuireEditor } from "@quirekit/core";
import { NodeSelection } from "@quirekit/pm";
import { StarterKit } from "@quirekit/starter-kit";
import { placeClassicEditorContextMenuCaret } from "./context-menu-selection";

const Atom = Node.create({ name: "testAtom", inline: true, group: "inline", atom: true, selectable: true,
  /** @returns Fixture markup. */
  parseHTML: () => [{ tag: "x-atom" }],
  /** @returns Fixture markup. */
  renderHTML: () => ["x-atom"] });

describe("context-menu selection", () => {
  it("selects a right-clicked inline object reported by the hit, and keeps a selection the pointer falls inside", () => {
    const editor = new QuireEditor({ extensions: [StarterKit, Atom],
      content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "ab" }, { type: "testAtom" }, { type: "text", text: "cd" }] }] } });
    try {
      placeClassicEditorContextMenuCaret(editor, { pos: 4, objectPosition: 3 });
      expect(editor.state.pm.selection).toBeInstanceOf(NodeSelection);
      expect(editor.state.pm.selection.from).toBe(3);
      placeClassicEditorContextMenuCaret(editor, { pos: 3, objectPosition: 3 });
      expect(editor.state.pm.selection.from).toBe(3);
      placeClassicEditorContextMenuCaret(editor, { pos: 6 });
      expect(editor.state.pm.selection.toJSON()).toEqual({ type: "text", anchor: 6, head: 6 });
    } finally { editor.destroy(); }
  });
});
