import { describe, expect, it } from "vitest";
import type { QuireBlockFlowExclusion, QuireBlockFlowExclusionBand } from "../block-types";
import { createOwnedActiveExclusions } from "./reflow";

describe("page-owned block flow exclusions", () => {
  it("leaves an exclusion unbounded until pagination supplies its page band", () => {
    const [result] = createOwnedActiveExclusions([createExclusion({ x: 30, y: 50, width: 40, height: 100 })], 20);

    expect(result?.rect).toEqual({ x: 30, y: 70, width: 40, height: 100 });
  });

  it("clips a tall exclusion to the page band holding its object", () => {
    // The page body spans flow rows 0..100; the exclusion starts at row 70.
    const [result] = createOwnedActiveExclusions(
      [createExclusion({ x: 30, y: 50, width: 40, height: 100 }, { start: -70, end: 30 })],
      20
    );

    expect(result?.rect).toEqual({ x: 30, y: 70, width: 40, height: 30 });
    expect(result?.placementY).toBeUndefined();
  });

  it("does not transfer an exclusion to the following page", () => {
    // The object's page body ends at row 100, above the exclusion at row 130.
    const result = createOwnedActiveExclusions(
      [createExclusion({ x: 30, y: 110, width: 40, height: 60 }, { start: -130, end: -30 })],
      20
    );

    expect(result).toEqual([]);
  });

  it("does not transfer an upward exclusion to the preceding page and keeps its unclipped placement", () => {
    // The page body starts at row 100, below the exclusion top at row 80.
    const [result] = createOwnedActiveExclusions(
      [createExclusion({ x: 30, y: -50, width: 40, height: 90 }, { start: 20, end: 120 })],
      130
    );

    expect(result?.rect).toEqual({ x: 30, y: 100, width: 40, height: 70 });
    expect(result?.placementY).toBe(80);
  });
});

/**
 * Creates one rectangle exclusion in an anchor-owning block's local space.
 *
 * @param rect - Local exclusion geometry.
 * @param pageBand - Optional page band relative to the exclusion top.
 * @returns Flow exclusion accepted by the sibling registry.
 */
function createExclusion(
  rect: Readonly<{ x: number; y: number; width: number; height: number }>,
  pageBand?: QuireBlockFlowExclusionBand
): QuireBlockFlowExclusion {
  return {
    ...(pageBand === undefined ? {} : { pageBand }),
    sourceAnchorId: "anchor",
    objectId: "object",
    rect,
    geometry: {
      kind: "rectangle",
      bounds: rect,
      side: "both",
      clearance: {
        blockStart: 0,
        inlineEnd: 0,
        blockEnd: 0,
        inlineStart: 0
      }
    }
  };
}
