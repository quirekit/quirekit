import { afterEach, expect, it } from "vitest";
import { createBlockEditor, type BlockEditorInstance } from "@quirekit/block-editor";
import { createBlockTableExtensions } from "../extension";
import { captureTableTarget } from "./actions";
import { createBlockTableMenu } from "./menu";
import { blockTableCornerItems } from "./catalog";
import { executeBlockTableTool } from "./tools";
import type { BlockTableMenuState } from "./types";

let session: BlockEditorInstance;
afterEach(() => session.destroy());

/** @returns An actual table session and the same semantic projections used by both hosts. */
function setup() {
  session = createBlockEditor({ extensions:createBlockTableExtensions() });
  const editor = session.editor;
  editor.commands.insertBlockTable({rowCount:2,columnCount:2});
  let current: BlockTableMenuState;
  const menu = createBlockTableMenu(editor, state => { current = state; });
  /** Publishes the selected range after a table edit. */
  function publish(): void {
    menu.project({target:captureTableTarget(editor),model:null,scrollModel:null,identity:0,placement:"top-start",selectionOwned:true});
  }
  publish();
  return {editor,menu,publish,read:() => current};
}

it("retains only a menu's own heading change and revokes stale actions", () => {
  const {menu,publish,read} = setup();
  const initial = read();
  initial.heading("firstRow",true);
  publish();
  expect(read().target?.doc).not.toBe(initial.target?.doc);
  expect(read().generation).toBe(initial.generation);
  read().execute("rowAfter");
  publish();
  expect(read().generation).toBeGreaterThan(initial.generation);
  const before = read().target!;
  expect(before.map.height).toBe(3);
  initial.execute("deleteTable");
  expect(read().target!.doc).toBe(before.doc);
  menu.dispose();
});

it("reports an incompatible paste without redispatching and forgets it with the old range", () => {
  const {editor,menu,publish,read} = setup();
  const before = editor.state.doc;
  const transaction = editor.state.pm.tr.setMeta("quirekit:word-table-paste",{status:"rejected",reason:"incompatible-merge"});
  editor.emit("clipboardPasteResult",{editor,transaction,status:"rejected",reason:"filtered"});
  expect(read().message).toContain("合并单元格");
  expect(editor.state.doc).toBe(before);
  read().execute("selectRow");
  publish();
  expect(read().message).toBe("");
  menu.dispose();
  editor.emit("clipboardPasteResult",{editor,transaction,status:"rejected",reason:"filtered"});
  expect(read().message).toBe("");
});

it("exposes executable corner actions only and rejects a second command against the stale table", () => {
  const { editor, read, publish } = setup();
  const target = read().target!;
  const items = blockTableCornerItems(editor, target);
  expect(items.map(item => item.value)).toEqual(["rows", "columns", "structure", "merge", "split", "align", "more"]);
  expect(items[0]?.children?.some(item => item.value === "rowAfter")).toBe(true);
  expect(executeBlockTableTool(editor, target, "rowAfter")).toBe(true);
  expect(executeBlockTableTool(editor, target, "deleteTable")).toBe(false);
  publish();
  expect(read().target!.map.height).toBe(3);
});
