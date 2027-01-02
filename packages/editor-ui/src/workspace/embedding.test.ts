import { describe, expect, it, vi } from "vitest";
import { editorFileItemsSlot, editorHostFileItems, embeddedFileMenu, joinHostFileItems, resolveEditorEmbedding, selectHostFileItem } from "./embedding";

const menu = [
  { value: "open", label: "Open" },
  { value: "s1", label: "", kind: "separator" as const },
  { value: "save", label: "Save" },
  { value: "export", label: "Export", kind: "submenu" as const, children: [
    { value: "word", label: "Word" }, { value: "image", label: "Image" }
  ] },
  { value: "s2", label: "", kind: "separator" as const },
  { value: "language", label: "Language", kind: "submenu" as const, children: [{ value: "lang-en", label: "English" }] }
];

describe("editor embedding", () => {
  it("keeps the complete menu in a standalone editor", () => {
    expect(embeddedFileMenu(menu, resolveEditorEmbedding(undefined), editorHostFileItems.pdf)).toBe(menu);
    expect(embeddedFileMenu(menu, resolveEditorEmbedding(false), editorHostFileItems.pdf)).toBe(menu);
  });

  it("leaves out host-owned commands with the separators around them", () => {
    const items = embeddedFileMenu(menu, resolveEditorEmbedding(true), editorHostFileItems.pdf);
    expect(items.map(item => item.value)).toEqual(["export"]);
  });

  it("reaches nested commands and drops the submenu they leave empty", () => {
    const one = embeddedFileMenu(menu, resolveEditorEmbedding({ hiddenFileItems: ["word"] }));
    expect(one.find(item => item.value === "export")?.children?.map(item => item.value)).toEqual(["image"]);
    const all = embeddedFileMenu(menu, resolveEditorEmbedding({ hiddenFileItems: ["word", "image"] }));
    expect(all.map(item => item.value)).toEqual(["open", "s1", "save", "s2", "language"]);
  });

  it("shows the header and file menu unless the host turns them off", () => {
    expect(resolveEditorEmbedding(true)).toMatchObject({ embedded: true, header: true, fileMenu: true });
    expect(resolveEditorEmbedding({ header: false, fileMenu: false })).toMatchObject({ embedded: true, header: false, fileMenu: false });
  });

  it("puts host commands before the editor's own and leaves out a clash", () => {
    let version = "History";
    const embedding = resolveEditorEmbedding({ fileItems: () => [{ value: "history", label: version }, { value: "save", label: "Publish" }] });
    const own = embeddedFileMenu(menu, embedding, ["open"]);
    expect(joinHostFileItems(own, embedding).map(item => item.value))
      .toEqual(["history", "save", "editor-items-start", "export", "s2", "language"]);
    version = "Versions";
    expect(joinHostFileItems(own, embedding)[0]?.label).toBe("Versions");
    expect(joinHostFileItems([], embedding).map(item => item.value)).toEqual(["history", "save"]);
    expect(joinHostFileItems(own, resolveEditorEmbedding(true))).toBe(own);
  });

  it("lets the host choose where the editor's commands go", () => {
    const slot = { value: editorFileItemsSlot, label: "", kind: "separator" as const };
    const embedding = resolveEditorEmbedding({ fileItems: () => [{ value: "history", label: "History" }, slot, { value: "trash", label: "Delete" }] });
    expect(joinHostFileItems([{ value: "print", label: "Print" }], embedding).map(item => item.value))
      .toEqual(["history", "editor-items-start", "print", "editor-items-end", "trash"]);
    expect(joinHostFileItems([], embedding).map(item => item.value)).toEqual(["history", "editor-items-start", "trash"]);
  });

  it("returns only host commands to the host", () => {
    const onFileSelect = vi.fn();
    const embedding = resolveEditorEmbedding({ onFileSelect, fileItems: () => [
      { value: "move", label: "Move", kind: "submenu", children: [{ value: "move:a", label: "A" }] }
    ] });
    expect(selectHostFileItem("move:a", embedding)).toBe(true);
    expect(selectHostFileItem("print", embedding)).toBe(false);
    expect(selectHostFileItem("print", undefined)).toBe(false);
    expect(onFileSelect.mock.calls).toEqual([["move:a"]]);
  });
});
