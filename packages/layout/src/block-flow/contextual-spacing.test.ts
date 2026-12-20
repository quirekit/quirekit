import { describe, expect, it } from "vitest";
import { applyQuireContextualSpacing } from "./contextual-spacing";
import { joinQuireDecorationGroup } from "./decoration-group";

const context = { key: "List", contextual: true, before: 12, after: 8 };

describe("contextual spacing", () => {
  it("drops only the sides facing a sibling with the same key", () => {
    const input = { spacingBefore: 12, spacingAfter: 8, spacingContext: context, layoutSignature: "p" };
    expect(applyQuireContextualSpacing(input, { key: "List" }, { key: "Body" })).toEqual({ spacingAfter: 8, spacingContext: context, layoutSignature: "p|ctx:10" });
    expect(applyQuireContextualSpacing(input, { key: "Body" }, { key: "List" })).toEqual({ spacingBefore: 12, spacingContext: context, layoutSignature: "p|ctx:01" });
    expect(applyQuireContextualSpacing(input, undefined, undefined)).toBe(input);
  });

  it("leaves non-contextual blocks and blocks without a context unchanged", () => {
    const plain = { spacingBefore: 12, spacingContext: { ...context, contextual: false } };
    expect(applyQuireContextualSpacing(plain, { key: "List" }, { key: "List" })).toBe(plain);
    const none = { spacingBefore: 12 };
    expect(applyQuireContextualSpacing(none, { key: "List" }, { key: "List" })).toBe(none);
  });

  it("re-derives an input adjusted for other neighbours", () => {
    const adjusted = applyQuireContextualSpacing({ spacingBefore: 12, spacingAfter: 8, spacingContext: context, layoutSignature: "p" }, { key: "List" }, { key: "List" });
    expect(adjusted).toEqual({ spacingContext: context, layoutSignature: "p|ctx:11" });
    expect(applyQuireContextualSpacing(adjusted, { key: "Body" }, { key: "Body" })).toEqual({ spacingBefore: 12, spacingAfter: 8, spacingContext: context, layoutSignature: "p" });
  });

  it("drops automatic spacing at container edges and between items of one list", () => {
    const automatic = { key: "Web", contextual: false, before: 18, after: 18, listKey: "Web|3",
      automatic: { before: true, after: true, afterAtEnd: true } };
    const input = { spacingBefore: 18, spacingAfter: 18, spacingContext: automatic, layoutSignature: "p" };
    expect(applyQuireContextualSpacing(input, null, null)).toMatchObject({ layoutSignature: "p|ctx:11" });
    expect(applyQuireContextualSpacing(input, { key: "Web", listKey: "Web|3" }, { key: "Web" })).toEqual({
      spacingAfter: 18, spacingContext: automatic, layoutSignature: "p|ctx:10" });
    expect(applyQuireContextualSpacing(input, { key: "Web" }, undefined)).toBe(input);
    const body = { ...input, spacingContext: { ...automatic, automatic: { ...automatic.automatic, afterAtEnd: false } } };
    expect(applyQuireContextualSpacing(body, { key: "Body" }, null)).toBe(body);
  });

  it("keeps its signature part ahead of a border group part across repeated joins", () => {
    const decoration = { groupKey: "box", top: { space: 1, lineWidth: 1 }, bottom: { space: 1, lineWidth: 1 } };
    let input: Parameters<typeof applyQuireContextualSpacing>[0] & { paragraphDecoration?: typeof decoration } = {
      spacingBefore: 12, spacingAfter: 8, spacingContext: context, paragraphDecoration: decoration, layoutSignature: "p"
    };
    for (let round = 0; round < 2; round += 1) {
      input = joinQuireDecorationGroup(applyQuireContextualSpacing(input, { key: "List" }, { key: "Body" }), "box", undefined);
    }
    expect(input.layoutSignature).toBe("p|ctx:10|group:10");
  });
});
