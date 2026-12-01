import { expect, it } from "vitest";
import { readMindMapStyle } from "@quirekit/mind-map";
import { mindEditorQuickStyleActive, mindEditorQuickStyles, mindEditorShapeOptions } from "./quick";

const appearance = { primary: "#4B67F2", onPrimary: "#ffffff", text: "#172131", surface: "#ffffff", soft: "rgba(75,103,242,.1)", border: "#c9d0dc", fontFamily: "sans-serif" };

it("derives portable six-digit colors from the theme", () => {
  for (const style of mindEditorQuickStyles(appearance)) {
    const explicit = Object.fromEntries(Object.entries(style.patch).filter(([, value]) => value !== null));
    expect(() => readMindMapStyle(explicit)).not.toThrow();
  }
  const soft = mindEditorQuickStyles(appearance).find(style => style.value === "soft")!;
  expect(soft.patch.fill).toMatch(/^#[0-9a-f]{6}$/);
  expect(soft.patch.color).toBe("#4b67f2");
});
it("marks a preset active only when every field it writes matches", () => {
  const [plainDefault, accent] = mindEditorQuickStyles(appearance);
  expect(mindEditorQuickStyleActive(plainDefault!, {})).toBe(true);
  expect(mindEditorQuickStyleActive(accent!, { ...accent!.patch })).toBe(true);
  expect(mindEditorQuickStyleActive(accent!, { ...accent!.patch, fill: null })).toBe(false);
});
it("offers the theme default and every admitted outline", () => {
  expect(mindEditorShapeOptions().map(option => option.shape)).toEqual([undefined, "rectangle", "rounded", "ellipse", "diamond"]);
});
