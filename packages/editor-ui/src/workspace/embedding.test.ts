import { describe, expect, it } from "vitest";
import { editorHostFileItems, embeddedFileMenu, resolveEditorEmbedding } from "./embedding";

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
});
