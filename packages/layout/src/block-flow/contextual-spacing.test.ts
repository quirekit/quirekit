import { describe, expect, it } from "vitest";
import { applyQuireContextualSpacing } from "./contextual-spacing";
import { joinQuireDecorationGroup } from "./decoration-group";

const context = { key: "List", contextual: true, before: 12, after: 8 };

describe("contextual spacing", () => {
  it("drops only the sides facing a sibling with the same key", () => {
    const input = { spacingBefore: 12, spacingAfter: 8, spacingContext: context, layoutSignature: "p" };
    expect(applyQuireContextualSpacing(input, "List", "Body")).toEqual({ spacingAfter: 8, spacingContext: context, layoutSignature: "p|ctx:10" });
    expect(applyQuireContextualSpacing(input, "Body", "List")).toEqual({ spacingBefore: 12, spacingContext: context, layoutSignature: "p|ctx:01" });
    expect(applyQuireContextualSpacing(input, undefined, undefined)).toBe(input);
  });

  it("leaves non-contextual blocks and blocks without a context unchanged", () => {
    const plain = { spacingBefore: 12, spacingContext: { ...context, contextual: false } };
    expect(applyQuireContextualSpacing(plain, "List", "List")).toBe(plain);
    const none = { spacingBefore: 12 };
    expect(applyQuireContextualSpacing(none, "List", "List")).toBe(none);
  });

  it("re-derives an input adjusted for other neighbours", () => {
    const adjusted = applyQuireContextualSpacing({ spacingBefore: 12, spacingAfter: 8, spacingContext: context, layoutSignature: "p" }, "List", "List");
    expect(adjusted).toEqual({ spacingContext: context, layoutSignature: "p|ctx:11" });
    expect(applyQuireContextualSpacing(adjusted, "Body", "Body")).toEqual({ spacingBefore: 12, spacingAfter: 8, spacingContext: context, layoutSignature: "p" });
  });

  it("keeps its signature part ahead of a border group part across repeated joins", () => {
    const decoration = { groupKey: "box", top: { space: 1, lineWidth: 1 }, bottom: { space: 1, lineWidth: 1 } };
    let input: Parameters<typeof applyQuireContextualSpacing>[0] & { paragraphDecoration?: typeof decoration } = {
      spacingBefore: 12, spacingAfter: 8, spacingContext: context, paragraphDecoration: decoration, layoutSignature: "p"
    };
    for (let round = 0; round < 2; round += 1) {
      input = joinQuireDecorationGroup(applyQuireContextualSpacing(input, "List", "Body"), "box", undefined);
    }
    expect(input.layoutSignature).toBe("p|ctx:10|group:10");
  });
});
