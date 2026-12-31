import { createEditor, Node, readQuireTransactionOrigin } from "@quirekit/core";
import { isHistoryTransaction, redoDepth, undoDepth } from "@quirekit/pm";
import { expect, it } from "vitest";
import { UndoRedo } from "./undo-redo";

it("isolates explicit operations while keeping adjacent typing in its normal group", () => {
  const editor = createEditor({ extensions: [UndoRedo,
    Node.create({ name: "doc", topNode: true, content: "block+" }),
    Node.create({ name: "paragraph", group: "block", content: "inline*" }),
    Node.create({ name: "text", group: "inline" })
  ] });
  editor.commands.insertContent("a"); editor.commands.insertContent("b");
  const before = editor.state.doc;
  expect(editor.can().closeHistory()).toBe(true);
  expect(editor.state.doc).toBe(before);
  // A can() probe must not close a live typing group.
  editor.commands.insertContent("c");
  editor.commands.undo(); expect(editor.getText()).toBe("");
  editor.commands.redo(); expect(editor.getText()).toBe("abc");
  editor.chain().closeHistory().insertContent("D").run();
  editor.commands.closeHistory(); editor.commands.insertContent("e");
  editor.commands.undo(); expect(editor.getText()).toBe("abcD");
  editor.commands.undo(); expect(editor.getText()).toBe("abc");
  editor.commands.undo(); expect(editor.getText()).toBe("");
  editor.destroy();
});

it("clears the undo history without changing the document", () => {
  const editor = createEditor({ extensions: [UndoRedo,
    Node.create({ name: "doc", topNode: true, content: "block+" }),
    Node.create({ name: "paragraph", group: "block", content: "inline*" }),
    Node.create({ name: "text", group: "inline" })
  ] });
  editor.commands.insertContent("a");
  editor.commands.closeHistory();
  editor.commands.insertContent("b");
  const before = editor.state.doc;
  expect(editor.commands.clearHistory()).toBe(true);
  expect(editor.state.doc).toBe(before);
  expect(editor.can().undo()).toBe(false);
  editor.commands.insertContent("c");
  editor.commands.undo();
  expect(editor.getText()).toBe("ab");
  expect(editor.can().undo()).toBe(false);
  editor.destroy();
});

it("starts fresh history only on a successful full document opening", () => {
  const editor = createEditor({ extensions: [UndoRedo,
    Node.create({ name: "doc", topNode: true, content: "block+" }),
    Node.create({ name: "paragraph", group: "block", content: "inline*" }),
    Node.create({ name: "text", group: "inline" })
  ] });
  const next = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "second" }] }] };
  try {
    editor.commands.insertContent("first");
    editor.chain().closeHistory().insertContent(" draft").run();
    editor.commands.undo();
    expect(editor.getText()).toBe("first");
    expect(editor.can().replaceDocument(next)).toBe(true);
    expect(() => editor.commands.replaceDocument({ type: "missing" }, { errorOnInvalidContent: true })).toThrow();
    expect(editor.can().undo()).toBe(true);
    expect(editor.can().redo()).toBe(true);

    // Subscribers must see a fresh history in the opening transaction itself.
    const opened: unknown[] = [];
    editor.on("transaction", ({ transaction }) => {
      if (transaction.docChanged) opened.push([readQuireTransactionOrigin(transaction),
        isHistoryTransaction(transaction), undoDepth(editor.state.pm), redoDepth(editor.state.pm)]);
    });
    editor.commands.replaceDocument(next, { emitUpdate: false });
    expect(opened).toEqual([["import", false, 0, 0]]);
    expect(editor.commands.undo()).toBe(false);
    expect(editor.commands.redo()).toBe(false);
    expect(editor.getText()).toBe("second");

    // Ordinary body replacement belongs to the current document and remains undoable.
    editor.commands.setContent({ type: "doc", content: [{ type: "paragraph" }] });
    expect(editor.commands.undo()).toBe(true);
    expect(editor.getText()).toBe("second");
    expect(editor.can().undo()).toBe(false);
    expect(editor.commands.redo()).toBe(true);
    expect(editor.getText()).toBe("");
  } finally { editor.destroy(); }
});

it("keeps a full replacement undoable when its caller records it", () => {
  const editor = createEditor({ extensions: [UndoRedo,
    Node.create({ name: "doc", topNode: true, content: "block+" }),
    Node.create({ name: "paragraph", group: "block", content: "inline*" }),
    Node.create({ name: "text", group: "inline" })
  ] });
  const next = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "restored" }] }] };
  try {
    editor.commands.insertContent("first");
    editor.commands.closeHistory();
    editor.chain().replaceDocument(next).setMeta("addToHistory", true).run();
    expect(editor.getText()).toBe("restored");
    editor.commands.undo(); expect(editor.getText()).toBe("first");
    editor.commands.undo(); expect(editor.getText()).toBe("");
  } finally { editor.destroy(); }
});
