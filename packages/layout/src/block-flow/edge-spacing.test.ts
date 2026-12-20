import { describe, expect, it } from "vitest";
import { collapseQuireLeadingSpacing, holdQuireContainerEdgeSpacing, readQuireContainerEdgeSpacing } from "./edge-spacing";
import { layoutQuireBlockFlowContainer } from "./layout";
import type { QuireBlockFlowBox, QuireBlockFlowInput } from "./types";

describe("container edge spacing", () => {
  it("moves the outer spacing of a plain container's edge children to the container", () => {
    const first = holdQuireContainerEdgeSpacing({ id: "a", range: { from: 1, to: 2 }, spacingBefore: 40, spacingAfter: 5 }, true, false);
    const last = holdQuireContainerEdgeSpacing({ id: "b", range: { from: 2, to: 3 }, spacingBefore: 6, spacingAfter: 10 }, false, true);
    expect(first).toMatchObject({ spacingBefore: 0, spacingAfter: 5 });
    expect(last).toMatchObject({ spacingBefore: 6, spacingAfter: 0 });
    expect(readQuireContainerEdgeSpacing(first, last)).toEqual({ spacingBefore: 40, spacingAfter: 10 });
    const plain = { id: "c", range: { from: 3, to: 4 } };
    expect(holdQuireContainerEdgeSpacing(plain, true, true)).toBe(plain);
    expect(readQuireContainerEdgeSpacing(plain, plain)).toEqual({});
  });

  it("collapses the spacing across the container edge to the larger side", () => {
    const children = [
      holdQuireContainerEdgeSpacing({ id: "in", range: { from: 2, to: 3 }, minHeight: 20, spacingBefore: 40, spacingAfter: 10 }, true, true)
    ];
    const layout = layoutQuireBlockFlowContainer({
      id: "doc", range: { from: 0, to: 6 }, rect: { x: 0, y: 0, width: 100, height: 0 }, blockHeight: 20, blockGap: 0,
      children: [
        { id: "before", range: { from: 0, to: 1 }, minHeight: 20, spacingAfter: 20 },
        { id: "box", range: { from: 1, to: 4 }, minHeight: 20, children, ...readQuireContainerEdgeSpacing(children[0], children[0]) },
        { id: "after", range: { from: 4, to: 5 }, minHeight: 20, spacingBefore: 60 }
      ],
      resolveChildren: (input: QuireBlockFlowInput) => input.children,
      isSpecialized: () => false,
      layoutSpecialized: () => undefined,
      decorateBox: (_input: QuireBlockFlowInput, box: QuireBlockFlowBox) => box
    });
    expect(layout.children.map(child => child.rect.y)).toEqual([0, 60, 140]);
  });

  it("keeps only the leading space before that exceeds the preceding space after", () => {
    const range = { from: 0, to: 1 };
    const inputs = [{ id: "a", range, spacingBefore: 40 }, { id: "b", range, spacingBefore: 40 }];
    expect(collapseQuireLeadingSpacing(inputs, 20).map(input => input.spacingBefore)).toEqual([20, 40]);
    expect(collapseQuireLeadingSpacing(inputs, 60)[0]).toEqual({ id: "a", range });
    expect(collapseQuireLeadingSpacing(inputs, 0)).toBe(inputs);
  });
});
