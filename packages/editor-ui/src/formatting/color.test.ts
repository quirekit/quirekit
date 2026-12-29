import { expect, it } from "vitest";
import { editorColorIcon } from "./color";

it("retains a committed swatch during editing unless the toolbar explicitly represents no paint", () => {
  const item = { iconAccentColor: "#000000" };
  expect(editorColorIcon(item, "#fff")).toEqual({ accentColor: "#000000" });
  expect(editorColorIcon({ ...item, iconEmpty: true }, "#fff")).toEqual({ empty: true });
  expect(editorColorIcon({ iconEmpty: true }, "#fff", false, "#123456")).toEqual({ accentColor: "#123456" });
});
