import { describe, expect, it } from "vitest";
import { resolveEditorEmbedding } from "@quirekit/editor-ui/workspace";
import { classicEmbeddedFileMenu, classicFileMenu } from "./files";

const services = ["document.export.json", "document.export.package"].map((id, order) => ({
  kind: "document-service", id, order, menuId: "export", menuLabel: "Export", label: id, operation: "export", service: id
} as const));

/** @param embedded - Host setting. @returns Every remaining command value. */
function values(embedded: Parameters<typeof resolveEditorEmbedding>[0]): string[] {
  const menu = classicFileMenu(services as never, [
    { entry: { value: "save", label: "Save" } }, { entry: { value: "menu-item:print", label: "Print" } }
  ], String);
  return classicEmbeddedFileMenu(menu, resolveEditorEmbedding(embedded))
    .flatMap(item => [item.value, ...item.children?.map(child => child.value) ?? []]);
}

describe("file menu inside a host page", () => {
  it("keeps every command in a standalone editor", () => {
    expect(values(undefined)).toHaveLength(5);
  });

  it("leaves saving to the host and hides contributions by id", () => {
    expect(values(true)).not.toContain("save");
    expect(values({ hiddenFileItems: ["document.export.json", "print"] }))
      .toEqual(["menu:export", "document-service:document.export.package"]);
    expect(values({ hiddenFileItems: ["export"] })).toEqual(["menu-item:print"]);
  });
});
