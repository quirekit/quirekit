import { describe, expect, it } from "vitest";
import type { QuireBlockFlowExclusion, QuireBlockFlowExclusionBand, QuireBlockLayoutInput } from "../block-types";
import { createOwnedActiveExclusions, reflowInputAgainstActiveExclusions } from "./reflow";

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

describe("sibling textblock reflow", () => {
  it("keeps a cycling column break local to the reflowed paragraph", () => {
    const { input } = createParagraph(3);
    const exclusion = createExclusion({ x: 0, y: 0, width: 40, height: 40 }, { start: 0, end: 40, breakAt: 8 });
    const result = reflowInputAgainstActiveExclusions(input, createOwnedActiveExclusions([exclusion], 0), 0, 200);

    expect(result.textFragments?.map(line => line.breakAfter)).toEqual([undefined, "column", undefined]);
    expect(input.textFragments?.[1]?.breakAfter).toBeUndefined();
  });

  it("keeps a paragraph whose lines all end above the rows an exclusion narrows", () => {
    const { input, calls } = createParagraph(2);
    const exclusion = { ...createExclusion({ x: 0, y: 100, width: 40, height: 40 }), rect: { x: 0, y: 100, width: 40, height: 40 } };

    expect(reflowInputAgainstActiveExclusions(input, [exclusion], 0, 200)).toBe(input);
    expect(calls).toHaveLength(0);
  });

  it("reflows a paragraph once an exclusion narrows a row one of its lines takes", () => {
    const { input, calls } = createParagraph(2);
    const exclusion = { ...createExclusion({ x: 0, y: 30, width: 40, height: 40 }), rect: { x: 0, y: 30, width: 40, height: 40 } };

    expect(reflowInputAgainstActiveExclusions(input, [exclusion], 0, 200)).not.toBe(input);
    expect(calls).toHaveLength(1);
  });
});

/**
 * Creates a paragraph input of 20px lines whose reflow records its calls.
 *
 * @param lines - Visual line count.
 * @returns Input and the row slots each reflow received.
 */
function createParagraph(lines: number): { readonly input: QuireBlockLayoutInput; readonly calls: unknown[] } {
  const calls: unknown[] = [];
  const textFragments = Array.from({ length: lines }, (_, line) => ({
    id: `fragment-${line}`, text: "text", range: { from: line * 4, to: line * 4 + 4 },
    rect: { x: 0, y: line * 20, width: 100, height: 20 }, lineHeight: 20, baseline: 16
  }));
  const input = {
    id: "paragraph", range: { from: 0, to: lines * 4 }, textFragments,
    textFlowReflow: {
      lineHeight: 20,
      reflow: (slots: unknown) => (calls.push(slots), { textFragments, localFlowExclusions: [] })
    }
  } as unknown as QuireBlockLayoutInput;
  return { input, calls };
}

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
