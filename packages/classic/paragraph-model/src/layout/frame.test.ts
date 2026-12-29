import { describe, expect, it } from "vitest";
import { isWordFrameReset, projectWordParagraphFrame } from "./frame";

describe("Word paragraph frames", () => {
  it("holds a line touching a drop cap's end beside it, but not one touching another frame", () => {
    expect(projectWordParagraphFrame({ dropCap: "drop", lines: 3, wrap: "around" }).holdsTouchingLine).toBe(true);
    expect(projectWordParagraphFrame({ dropCap: "margin", lines: 3, wrap: "around" }).holdsTouchingLine).toBe(true);
    expect(projectWordParagraphFrame({ wrap: "around", w: 2000, h: 600 }).holdsTouchingLine).toBeUndefined();
  });

  it("leaves a paragraph in the text flow when it resets the frame of its style", () => {
    const reset = { w: 0, hSpace: 0, wrap: "auto", vAnchor: "margin", hAnchor: "text", xAlign: "left", yAlign: "inline" } as const;
    expect(isWordFrameReset(reset)).toBe(true);
    expect(isWordFrameReset({ ...reset, w: 2000 })).toBe(false);
    expect(isWordFrameReset({ ...reset, vAnchor: "page" })).toBe(false);
    expect(isWordFrameReset({ wrap: "around", xAlign: "left" })).toBe(false);
  });
});
