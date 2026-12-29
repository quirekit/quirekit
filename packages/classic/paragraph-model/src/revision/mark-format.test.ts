import { describe, expect, it } from "vitest";
import { paragraphMarkFormatting, settleParagraphMarkFormat } from "./mark-format";

/** @param children - Children of the paragraph mark's `w:rPr`. @returns Paragraph properties kept from the file. */
function kept(children: unknown[]): Record<string, unknown> {
  return { preservation: { litAstAttrs: { markFormatRevision: { id: "1" }, _markRPr: { "w:rPr": children } } } };
}

const change = { "w:rPrChange": [{ "w:rPr": [{ "w:i": [] }] }] };
const value = kept([{ "w:b": [] }, { "w:ins": [] }, change]);

describe("the formatting of a paragraph mark kept from the file", () => {
  it("accepting keeps the current formatting and takes the change away", () => {
    expect(settleParagraphMarkFormat(value, "accept")).toEqual({ preservation: { litAstAttrs: { _markRPr: { "w:rPr": [{ "w:b": [] }, { "w:ins": [] }] } } } });
  });

  it("rejecting puts the former formatting back and keeps the mark's own insertion", () => {
    expect(settleParagraphMarkFormat(value, "reject")).toEqual({ preservation: { litAstAttrs: { _markRPr: { "w:rPr": [{ "w:i": [] }, { "w:ins": [] }] } } } });
  });

  it("leaves a paragraph that keeps nothing of its file as it is", () => {
    const plain = { alignment: "center" };
    expect(settleParagraphMarkFormat(plain, "accept")).toBe(plain);
  });

  it("reads the current formatting from the marks or the change the paragraph keeps", () => {
    const marks = [{ type: "bold" }];
    expect(paragraphMarkFormatting({ preservation: { litAstAttrs: { paragraphMarkMarks: marks } } })).toBe(marks);
    expect(paragraphMarkFormatting({ preservation: { litAstAttrs: { markFormatRevision: { before: [], after: marks } } } })).toBe(marks);
    expect(paragraphMarkFormatting(null)).toBeUndefined();
  });
});
