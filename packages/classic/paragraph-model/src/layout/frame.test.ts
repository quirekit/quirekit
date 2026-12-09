import { describe, expect, it } from "vitest";
import { projectWordParagraphFrame } from "./frame";

describe("Word paragraph frames", () => {
  it("holds a line touching a drop cap's end beside it, but not one touching another frame", () => {
    expect(projectWordParagraphFrame({ dropCap: "drop", lines: 3, wrap: "around" }).holdsTouchingLine).toBe(true);
    expect(projectWordParagraphFrame({ dropCap: "margin", lines: 3, wrap: "around" }).holdsTouchingLine).toBe(true);
    expect(projectWordParagraphFrame({ wrap: "around", w: 2000, h: 600 }).holdsTouchingLine).toBeUndefined();
  });
});
