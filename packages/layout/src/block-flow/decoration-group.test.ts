import { describe, expect, it } from "vitest";
import { joinQuireDecorationGroup, resolveQuireDecorationGroupExtension } from "./decoration-group";
import type { QuireGroupableBlockInput, QuireGroupableDecoration, QuireGroupBorder } from "./types";

const border = { space: 4, lineWidth: 1 };
const input = (between?: QuireGroupBorder): QuireGroupableBlockInput<QuireGroupableDecoration> & { readonly id: string } => ({
  id: "p", layoutSignature: "sig", blockStartInset: 5, blockEndInset: 5,
  paragraphDecoration: { top: border, bottom: border, groupKey: "box", ...(between ? { between } : {}) } });

describe("paragraph border groups", () => {
  // Word measurement: one box per group, no inner borders or border space, the between border between paragraphs.
  it("drops the inner borders of a group and keeps the between border's space", () => {
    const middle = joinQuireDecorationGroup(input(), "box", "box");
    expect(middle).toMatchObject({ paragraphDecoration: { joinsPrevious: true, joinsNext: true }, layoutSignature: "sig|group:11" });
    expect(middle.blockStartInset).toBeUndefined();
    expect(middle.blockEndInset).toBeUndefined();
    const between = joinQuireDecorationGroup(input(border), "box", undefined);
    expect(between).toMatchObject({ blockStartInset: 5, blockEndInset: 5, paragraphDecoration: { joinsPrevious: true } });
    expect(joinQuireDecorationGroup(input(border), undefined, "box")).toMatchObject({ blockStartInset: 5, blockEndInset: 4 });
  });

  it("leaves paragraphs whose neighbours differ, and re-derives a previously joined input", () => {
    const plain = input();
    expect(joinQuireDecorationGroup(plain, "other", undefined)).toBe(plain);
    const joined = joinQuireDecorationGroup(plain, "box", "box");
    const parted = joinQuireDecorationGroup(joined, undefined, undefined);
    expect(parted).toMatchObject({ blockStartInset: 5, blockEndInset: 5, layoutSignature: "sig" });
    expect(parted.paragraphDecoration?.joinsNext).toBeUndefined();
    expect(joinQuireDecorationGroup(joined, "box", "box")).toBe(joined);
  });

  it("extends a grouped box down to the next paragraph's box", () => {
    expect(resolveQuireDecorationGroupExtension(100, { joinsNext: true }, 130, { joinsPrevious: true })).toBe(30);
    expect(resolveQuireDecorationGroupExtension(100, { joinsNext: true }, 130, { joinsPrevious: true, between: border })).toBe(25);
    expect(resolveQuireDecorationGroupExtension(100, {}, 130, { joinsPrevious: true })).toBe(0);
  });
});
