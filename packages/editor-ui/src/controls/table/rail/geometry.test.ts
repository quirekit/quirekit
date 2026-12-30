import { describe, expect, it } from "vitest";
import { editorUITableColumnRailInset } from "./geometry";

describe("column rail inset", () => {
  it("keeps the whole rail where the text above leaves room for it", () => {
    expect(editorUITableColumnRailInset(undefined)).toBeUndefined();
    expect(editorUITableColumnRailInset(13)).toBeUndefined();
    expect(editorUITableColumnRailInset(40)).toBeUndefined();
  });

  it("cuts what the text above leaves no room for, down to a thin band along the table", () => {
    expect(editorUITableColumnRailInset(10)).toBe(3);
    expect(editorUITableColumnRailInset(5)).toBe(6);
    expect(editorUITableColumnRailInset(0)).toBe(6);
    expect(editorUITableColumnRailInset(-4)).toBe(6);
  });
});
