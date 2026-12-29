import { expect, it, vi } from "vitest";
import { createBlockEditor } from "../../index";
import { commitBlockColor, commitBlockField, createBlockPalette, initialBlockPalette } from "./fields";

/** @returns A document with two distinct ranges for checking delayed picker events. */
function fixture() {
  const instance = createBlockEditor({ content: { type: "doc", content: [
    { type: "paragraph", content: [{ type: "text", text: "Sample" }] }
  ] } });
  instance.editor.commands.setTextSelection({ from: 1, to: 4 });
  return instance;
}

it("routes catalog fields through a single focus and validation boundary", () => {
  const instance = fixture(), editor = instance.editor;
  const execute = vi.fn();
  const first = editor.state.pm;
  expect(commitBlockField(editor,first,"size","all",14,execute)).toBe(true);
  expect(editor.getAttributes("textStyle").fontSize).toBe("14pt");
  expect(commitBlockField(editor,first,"block","all","paragraph",execute)).toBe(false);
  expect(commitBlockField(editor,editor.state.pm,"font","latin","font:Georgia",execute)).toBe(true);
  const second = editor.state.pm;
  editor.commands.setTextSelection({from:4,to:7});
  expect(commitBlockField(editor,second,"size","all",32,execute)).toBe(false);
  expect(execute).not.toHaveBeenCalled();
  expect(commitBlockField(editor,editor.state.pm,"block","all","paragraph",execute)).toBe(true);
  expect(execute).toHaveBeenCalledWith("paragraph");
  instance.destroy();
});

it("remembers only committed colors for the original range and keeps reset out of recents", () => {
  const instance = fixture(), editor = instance.editor;
  const first = editor.state.pm;
  const recent = ["#224466","#ff9933"];
  expect(commitBlockColor(editor,first,true,"#ff9933",recent)).toEqual(["#ff9933","#224466"]);
  expect(editor.getAttributes("textStyle").backgroundColor).toBe("#ff9933");
  expect(commitBlockColor(editor,first,false,"#111111",recent)).toBeNull();
  expect(commitBlockColor(editor,editor.state.pm,true,null,recent)).toEqual(recent);
  expect(editor.getAttributes("textStyle").backgroundColor).toBeFalsy();
  editor.setEditable(false);
  expect(commitBlockColor(editor,editor.state.pm,false,"#ff9933",recent)).toBeNull();
  instance.destroy();
});

it("discards uncommitted previews and guards precision edits across range changes", () => {
  const instance = fixture(), editor = instance.editor;
  let state = initialBlockPalette();
  const palette = createBlockPalette(editor,false,next => { state = next; });
  palette.setOpen(true);
  palette.preview("#449922");
  expect(state.draft).toBe("#449922");
  expect(editor.getAttributes("textStyle").color).toBeFalsy();
  palette.setOpen(false);
  expect(state.draft).toBeNull();
  palette.setOpen(true);
  palette.commit("#224466");
  palette.commit("#883355");
  expect(state.recent).toEqual(["#883355","#224466"]);
  editor.commands.setTextSelection({from:4,to:7});
  palette.commit("#ff1133");
  expect(editor.getAttributes("textStyle").color).toBeFalsy();
  palette.setOpen(false);
  palette.repeat("#224466");
  expect(editor.getAttributes("textStyle").color).toBe("#224466");
  expect(state.recent).toEqual(["#224466","#883355"]);
  instance.destroy();
});
