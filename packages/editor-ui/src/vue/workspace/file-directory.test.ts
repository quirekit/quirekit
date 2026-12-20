import { expect, it } from "vitest";
import type { QuireKitMenuEntry } from "@quirekit/ui";
import { fileDirectory } from "./file-directory";

const files: readonly QuireKitMenuEntry[] = [
  { value: "open", label: "Open", shortcut: ["Ctrl", "O"] },
  { value: "export", label: "Export", kind: "submenu", icon: "fileOutput", children: [
    { value: "native", label: "Native", fileKind: "document" },
    { value: "pdf", label: "PDF", fileKind: "pdf", suffix: ".pdf", reason: "Busy", disabled: true }
  ] },
  { value: "language", label: "Language", kind: "submenu", children: [
    { value: "options", kind: "radio-group", label: "Language", selectedValue: "en", children: [{ value: "en", label: "English" }] }
  ] }
];

it("projects a single panel for narrow hosts without losing state or changing desktop entries", () => {
  const root = fileDirectory(files, [], "Back");
  expect(root.rows[0]?.shortcut).toBeUndefined();
  expect(root.rows[1]).toMatchObject({ kind: "item", closeOnSelect: false, value: "export", icon: "fileOutput" });
  expect(root.branches.has("export")).toBe(true);
  const nested = fileDirectory(files, ["export"], "Back");
  expect(nested.rows[0]).toMatchObject({ label: "Back", closeOnSelect: false });
  expect(nested.rows.at(-1)).toMatchObject({ fileKind: "pdf", suffix: ".pdf", reason: "Busy", disabled: true });
  expect(fileDirectory(files, ["language"], "Back").rows.at(-1)).toMatchObject({ selectedValue: "en" });
  expect(files[0]?.shortcut).toEqual(["Ctrl", "O"]);
  expect(files[1]?.kind).toBe("submenu");
});

it("drops revoked branches and keeps a host command that uses the back row's default key", () => {
  const blocked = [{ ...files[1]!, disabled: true }, { value: "file-back", label: "Host" }];
  const dir = fileDirectory(blocked, ["export"], "Back");
  expect(dir.depth).toBe(0);
  expect(dir.branches.size).toBe(0);
  expect(dir.back).not.toBe("file-back");
});

it("revalidates an active branch after a provider or permission disappears", () => {
  const denied = { ...files[1]!, children: [files[1]!.children![1]!] };
  const current = fileDirectory([denied], ["export"], "Back");
  expect(current.depth).toBe(0);
  expect(current.rows[0]).toMatchObject({ reason: "Busy", disabled: true });
  expect(fileDirectory([{ ...denied, children: [] }], [], "Back").rows).toEqual([]);
});
