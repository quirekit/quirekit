import { describe, expect, it } from "vitest";
import { exportLitAstTextStyleSnapshot, importLitAstTextStyleSnapshot } from "../docx/snapshot";
import { resolveTextBorderCanvasStyle } from "./value";

describe("text border", () => {
  it("round-trips the modeled w:bdr attributes through the canonical mark", () => {
    const litAst = { val: "double", sz: 4, space: 0, color: "FF0000" };
    const canonical = importLitAstTextStyleSnapshot({ textBorder: litAst }, "test");
    expect(canonical.textBorder).toEqual({ style: "double", width: 0.5, space: 0, color: "#ff0000" });
    expect(exportLitAstTextStyleSnapshot(canonical, "test").textBorder).toEqual(litAst);
  });

  it("projects points to CSS pixels and keeps the automatic color open", () => {
    expect(resolveTextBorderCanvasStyle({ style: "single", width: 0.75, space: 3, color: "auto" }))
      .toEqual({ style: "single", lineWidth: 1, space: 4 });
    expect(resolveTextBorderCanvasStyle({ style: "none" })).toBeNull();
  });

  it("rejects malformed borders", () => {
    expect(() => importLitAstTextStyleSnapshot({ textBorder: { val: "single", sz: -1 } }, "test")).toThrow(TypeError);
  });
});
