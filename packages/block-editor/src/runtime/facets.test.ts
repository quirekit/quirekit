import { expect, it } from "vitest";
import { blockCompactSelectionItems, blockSelectionRows, blockToolbarItems, createBlockEditor as createNativeSession,
  createBlockSearch, readBlockFormatting, setBlockFont } from "../controls";
import { createBlockEditor } from "../index";

it("shares the complete document model while keeping the framework's dialog factories outside the profile", () => {
  const source = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello 字体" }] }] };
  const original = createBlockEditor({ content: source });
  const native = createNativeSession({ content: original.editor.getJSON() });
  try {
    const { editor } = native;
    expect(editor.extensions.map(item => item.name)).toEqual(original.editor.extensions.map(item => item.name));
    expect(Object.keys(editor.commands)).toEqual(Object.keys(original.editor.commands));
    expect(editor.getJSON()).toEqual(original.editor.getJSON());
    expect(editor.commands.setTextSelection({ from: 1, to: 6 })).toBe(true);
    expect(setBlockFont(editor, "latin", "Arial")).toBe(true);
    expect(editor.getAttributes("textStyle")).toMatchObject({ fontFamilyLatin: "Arial" });
    expect(editor.commands.undo()).toBe(true);
    expect(editor.getJSON()).toEqual(original.editor.getJSON());
  } finally {
    native.destroy();
    original.destroy();
  }
});

it("keeps every selection command on small screens and puts marks before wide font fields", () => {
  const instance = createNativeSession();
  try {
    const { editor } = instance;
    const items = blockToolbarItems(editor, readBlockFormatting(editor.state.pm), true, false, false);
    const desktop = blockSelectionRows(items).flatMap(row => row.items.map(item => item.value));
    const compact = blockCompactSelectionItems(items).map(item => item.value);
    expect(compact.slice(0, 3)).toEqual(["bold", "italic", "underline"]);
    expect(compact.slice(-2)).toEqual(["font", "size"]);
    expect([...compact].sort()).toEqual([...desktop].sort());
  } finally { instance.destroy(); }
});

it("limits replacing to the initial range, including an undoable replacement", () => {
  const instance = createNativeSession({content:{type:"doc", content:[{type:"paragraph", content:[{type:"text", text:"one one"}]}]}});
  const {editor} = instance;
  editor.commands.setTextSelection({from:1,to:4});
  const task = createBlockSearch(editor);
  const stop = task.subscribe(() => undefined);
  try {
    expect(task.query).toBe("one");
    task.search(task.query, ["selection"]);
    expect(task.snapshot().count).toBe(1);
    task.replace("two",true);
    expect(editor.getText().trim()).toBe("two one");
    expect(editor.commands.undo()).toBe(true);
    expect(editor.getText().trim()).toBe("one one");
  } finally { stop(); instance.destroy(); }
});
