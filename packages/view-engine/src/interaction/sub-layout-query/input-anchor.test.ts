import type { QuireLayoutQueryProductOwner } from "@quirekit/layout/products";
import { describe, expect, it } from "vitest";
import type {
  QuireLayoutNode
} from "../../layout";
import { createQuireSubLayoutQueryProductsWithLazyCarets } from "../../layout/engine/sub-layout/lazy-products";
import { resolveQuireSubLayoutInputAnchor } from "./input-anchor";

describe("resolveQuireSubLayoutInputAnchor", () => {
  it("leaves the caret products of cells outside the position unbuilt", () => {
    const built: string[] = [];
    const cell = (id: string, from: number, to: number): QuireLayoutNode => ({
      id, kind: "block", range: { from, to }, rect: { x: 0, y: 0, width: 100, height: 24 },
      subLayoutQueryProducts: createQuireSubLayoutQueryProductsWithLazyCarets({ selectionRects: [], hitTargets: [] }, () => {
        built.push(id);
        return {
          caretStops: [],
          inputAnchors: [{ position: { pos: from + 1, bias: 1 }, rect: { x: 0, y: 0, width: 1, height: 24 }, role: "caret" }]
        };
      }, { from, to }),
      children: []
    });

    const anchor = resolveQuireSubLayoutInputAnchor([cell("first", 1, 8), cell("second", 10, 18)], 11, "caret");

    expect(anchor?.position.pos).toBe(11);
    expect(built).toEqual(["second"]);
  });

  it("prefers leading input affinity for duplicate wrapped caret positions", () => {
    const nodes: readonly QuireLayoutNode[] = [
      {
        id: "table-cell",
        kind: "block",
        range: { from: 1, to: 8 },
        rect: { x: 0, y: 0, width: 100, height: 48 },
        subLayoutQueryProducts: {
          selectionRects: [],
          hitTargets: [],
          caretStops: [],
          inputAnchors: [
            {
              position: { pos: 4, bias: -1 },
              rect: { x: 80, y: 0, width: 1, height: 24 },
              role: "caret"
            },
            {
              position: { pos: 4, bias: 1 },
              rect: { x: 0, y: 24, width: 1, height: 24 },
              role: "caret"
            }
          ]
        },
        children: []
      }
    ];

    expect(resolveQuireSubLayoutInputAnchor(nodes, 4, "caret")?.rect).toEqual({
      x: 0,
      y: 24,
      width: 1,
      height: 24
    });
  });

  it("uses a reference rect to choose the visible repeated anchor", () => {
    const nodes: readonly QuireLayoutNode[] = [
      {
        id: "table-cell",
        kind: "block",
        range: { from: 1, to: 8 },
        rect: { x: 0, y: 0, width: 100, height: 220 },
        subLayoutQueryProducts: {
          selectionRects: [],
          hitTargets: [],
          caretStops: [],
          inputAnchors: [
            {
              position: { pos: 4, bias: 1 },
              rect: { x: 0, y: 24, width: 1, height: 24 },
              role: "caret"
            },
            {
              position: { pos: 4, bias: 1 },
              rect: { x: 0, y: 184, width: 1, height: 24 },
              role: "caret"
            }
          ]
        },
        children: []
      }
    ];

    expect(
      resolveQuireSubLayoutInputAnchor(
        nodes,
        4,
        "caret",
        { x: 40, y: 184, width: 1, height: 24 }
      )?.rect
    ).toEqual({
      x: 0,
      y: 184,
      width: 1,
      height: 24
    });
  });

  it("preserves query-product owner facts on the selected anchor", () => {
    const queryOwner: QuireLayoutQueryProductOwner = {
      sourceRootId: "table-cell:semantic-a:cell-a",
      sourceFragmentId: "cell-a#p2",
      coordinateSpace: "document",
      sourceCoordinateSpace: "table-cell-local"
    };
    const nodes: readonly QuireLayoutNode[] = [
      {
        id: "table-cell",
        kind: "block",
        range: { from: 1, to: 8 },
        rect: { x: 0, y: 0, width: 100, height: 48 },
        subLayoutQueryProducts: {
          selectionRects: [],
          hitTargets: [],
          caretStops: [],
          inputAnchors: [
            {
              position: { pos: 4, bias: 1 },
              rect: { x: 0, y: 24, width: 1, height: 24 },
              role: "caret",
              queryOwner
            }
          ]
        },
        children: []
      }
    ];

    expect(resolveQuireSubLayoutInputAnchor(nodes, 4, "caret")?.queryOwner)
      .toBe(queryOwner);
  });
});
