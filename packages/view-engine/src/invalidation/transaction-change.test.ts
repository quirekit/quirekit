import { createEditor, type QuireEditor } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it } from "vitest";
import { deriveQuireLayoutDirtyRangeFromTransaction, deriveQuireLayoutDirtyRangeFromTransactions } from ".";

describe("changed range of in-place node changes", () => {
  it("bounds a split followed by an attribute on the new block to the two halves", () => {
    const editor = createHeadingEditor(["One", "Two two", "Three", "Four"]);
    const second = editor.state.doc.child(0).nodeSize;
    // Enter in the middle of the second block, then a follow-up transaction
    // that stamps an attribute on the block the split created.
    const split = editor.state.pm.tr.split(second + 4);
    const afterSplit = editor.state.pm.apply(split);
    const created = second + 5;
    const stamp = afterSplit.tr.setNodeAttribute(created, "level", 3);

    const dirty = deriveQuireLayoutDirtyRangeFromTransactions([split, stamp])!;
    expect(dirty.reason).toBe("fallback");
    expect(dirty.changedRange).toEqual({ from: second + 4, to: created + stamp.doc.nodeAt(created)!.nodeSize });
    expect(dirty.firstTopLevelBlockIndex).toBe(1);
  });

  it("follows the changed node through later steps of the same transaction", () => {
    const editor = createHeadingEditor(["One", "Two", "Three", "Four"]);
    const third = editor.state.doc.child(0).nodeSize + editor.state.doc.child(1).nodeSize;
    // The attribute is set first; the split ahead of the node then moves it by two positions.
    const transaction = editor.state.pm.tr.setNodeAttribute(third, "level", 3).split(3);

    const dirty = deriveQuireLayoutDirtyRangeFromTransaction(transaction)!;
    expect(transaction.doc.nodeAt(third + 2)!.attrs.level).toBe(3);
    expect(dirty.changedRange).toEqual({ from: 3, to: third + 2 + transaction.doc.nodeAt(third + 2)!.nodeSize });
  });

  it("keeps an update that only changes a node in place unbounded", () => {
    const editor = createHeadingEditor(["One", "Two", "Three"]);
    const second = editor.state.doc.child(0).nodeSize;
    const attribute = editor.state.pm.tr.setNodeAttribute(second, "level", 3);
    const whole = { from: 0, to: attribute.doc.content.size };

    // An attribute can change other nodes, so alone it promises nothing about the rest.
    expect(deriveQuireLayoutDirtyRangeFromTransaction(attribute)).toMatchObject({ reason: "content", changedRange: whole });

    // Text typed in the same update does not make the attribute's effect local either.
    const typed = editor.state.pm.apply(attribute).tr.insertText("x", 2);
    expect(deriveQuireLayoutDirtyRangeFromTransactions([attribute, typed])!.changedRange)
      .toEqual({ from: 0, to: typed.doc.content.size });
    const together = editor.state.pm.tr.insertText("x", 2).setNodeAttribute(second + 1, "level", 3);
    expect(deriveQuireLayoutDirtyRangeFromTransaction(together)!.changedRange)
      .toEqual({ from: 0, to: together.doc.content.size });
  });

  it("keeps a document attribute unbounded next to a structural change", () => {
    const editor = createHeadingEditor(["One", "Two", "Three"]);
    const transaction = editor.state.pm.tr.split(3).setDocAttribute("settings", { tab: 1 });

    expect(deriveQuireLayoutDirtyRangeFromTransaction(transaction)!.changedRange)
      .toEqual({ from: 0, to: transaction.doc.content.size });
  });
});

/**
 * @param texts - Text of each heading.
 * @returns Editor whose document holds one level-two heading per text.
 */
function createHeadingEditor(texts: readonly string[]): QuireEditor {
  const editor = createEditor({ extensions: [StarterKit.configure({ undoRedo: false })] });
  editor.setContent({
    type: "doc",
    content: texts.map(text => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] }))
  });
  return editor;
}
