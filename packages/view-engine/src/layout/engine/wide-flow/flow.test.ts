import { describe, expect, it } from "vitest";
import { createQuireLeafFlowCache } from "../../cache/leaf-flow";
import type { QuireLeafFlowCache } from "../../cache/leaf-flow";
import { createQuireSpannedContainerInput, readQuireLayoutBoxSpans } from "../../spans";
import { createQuireChildSpanList, type QuireChildSpan } from "@quirekit/layout/block-flow";
import { layoutQuireBlockContainer } from "../block";
import type { QuireBlockLayoutInput } from "../block-types";
import { visitQuireContributingChildBoxes } from "../child-contributors";
import type { QuireLayoutBox } from "../types";

describe("wide container flow", () => {
  it("lays out spanned children exactly like a plain child array", () => {
    const leaves = createLeaves();
    expect(layoutWide([span(leaves, 0, 80, 0)])).toEqual(layoutPlain(leaves));
  });

  it.each([65, 66, 67, 68, 69, 70])("keeps the boxes on both sides of child %i when only positions change", (changed) => {
    const cache = createQuireLeafFlowCache();
    const leaves = createLeaves();
    layoutWide([span(leaves, 0, 80, 0)], cache);

    // The edited child grows by three positions and keeps its height; children
    // 0, 3, 6, ... add leading distance to their predecessor, so the kept range
    // ahead of the edit ends either on an extended box or on a plain one.
    const edited: QuireBlockLayoutInput = { ...leaves[changed]!, range: { from: leaves[changed]!.range.from, to: leaves[changed]!.range.to + 3 } };
    const wide = layoutWide([span(leaves, 0, changed, 0), span([edited], 0, 1, 0), span(leaves, changed + 1, 79 - changed, 3)], cache);
    const counters = cache.snapshot();
    expect(counters.spanChildren).toBe(79);
    expect(counters.boxesPlaced).toBe(0);
    expect(counters.boxArrays).toBe(0);

    const current = [...leaves.slice(0, changed), edited, ...leaves.slice(changed + 1).map(leaf => move(leaf, 3))];
    expect(wide).toEqual(layoutPlain(current));
    expect(cache.snapshot().boxArrays).toBe(1);
  });

  it("places only the child that is read", () => {
    const cache = createQuireLeafFlowCache();
    const leaves = createLeaves();
    layoutWide([span(leaves, 0, 80, 0)], cache);
    const edited: QuireBlockLayoutInput = { ...leaves[40]!, range: { from: leaves[40]!.range.from, to: leaves[40]!.range.to + 3 } };
    const list = readQuireLayoutBoxSpans(layoutWide([span(leaves, 0, 40, 0), span([edited], 0, 1, 0), span(leaves, 41, 39, 3)], cache))!;

    expect(list.at(60).range).toEqual({ from: 603, to: 613 });
    expect(list.at(10).range).toEqual({ from: 100, to: 110 });
    expect(cache.snapshot()).toMatchObject({ boxesPlaced: 1, boxArrays: 0 });
  });

  it("keeps the boxes below a child that changed height and moves them down in the flow", () => {
    const cache = createQuireLeafFlowCache();
    const leaves = createLeaves();
    layoutWide([span(leaves, 0, 80, 0)], cache);

    const taller: QuireBlockLayoutInput = { ...leaves[30]!, minHeight: 90 };
    const grown = [span(leaves, 0, 30, 0), span([taller], 0, 1, 0), span(leaves, 31, 49, 0)];
    const current = [...leaves.slice(0, 30), taller, ...leaves.slice(31)];
    const wide = layoutWide(grown, cache);
    expect(cache.snapshot()).toMatchObject({ spanChildren: 79, boxesPlaced: 0, boxArrays: 0 });
    const list = readQuireLayoutBoxSpans(wide)!;
    expect(list.spans.map(run => [run.count, run.positionDelta, run.flowDelta])).toEqual([[29, 0, 0], [2, 0, 0], [49, 0, 68]]);
    expect(wide).toEqual(layoutPlain(current));

    // Shrinking it back moves them up again; the deltas return to zero.
    const restored = layoutWide([span(leaves, 0, 80, 0)], cache);
    expect(readQuireLayoutBoxSpans(restored)!.spans.at(-1)).toMatchObject({ count: 49, flowDelta: 0 });
    expect(restored).toEqual(layoutPlain(leaves));
  });

  it("keeps the boxes behind an inserted or removed child and renames them to their current index", () => {
    const cache = createQuireLeafFlowCache();
    const leaves = createLeaves();
    layoutWide([span(leaves, 0, 80, 0)], cache);

    // A child of four positions is inserted at index 30: the fifty children
    // behind it sit one index later, four positions later and lower in the flow.
    const added: QuireBlockLayoutInput = { id: "leaf-30", range: { from: 300, to: 304 }, minHeight: 31, spacingAfter: 2 };
    const inserted = [...leaves.slice(0, 30), added, ...leaves.slice(30).map((leaf, index) => rename(move(leaf, 4), 31 + index))];
    const wide = layoutWide([span(leaves, 0, 30, 0), span([added], 0, 1, 0), { ...span(leaves, 30, 50, 4), indexDelta: 1 }], cache);
    expect(cache.snapshot()).toMatchObject({ spanChildren: 80, boxArrays: 0 });
    const list = readQuireLayoutBoxSpans(wide)!;
    expect(list.spans.at(-1)).toMatchObject({ count: 50, positionDelta: 4, indexDelta: 1 });
    expect(list.at(45)).toMatchObject({ id: "leaf-45", range: { from: 444, to: 454 } });
    expect(wide).toEqual(layoutPlain(inserted));

    // Child 11 is removed: child 12 now adds its leading distance to box 10
    // instead, and everything behind returns to its origin index or moves ahead of it.
    const removed = [...inserted.slice(0, 11), ...inserted.slice(12).map((leaf, index) => rename(move(leaf, -10), 11 + index))];
    const narrowed = layoutWide([
      span(leaves, 0, 11, 0), { ...span(leaves, 12, 18, -10), indexDelta: -1 },
      { ...span([added], 0, 1, -10), indexDelta: -1 }, span(leaves, 30, 50, -6)
    ], cache);
    expect(cache.snapshot().spanChildren).toBe(159);
    expect(readQuireLayoutBoxSpans(narrowed)!.spans.at(-1)).toMatchObject({ count: 50, positionDelta: -6, indexDelta: 0 });
    expect(narrowed).toEqual(layoutPlain(removed));
  });

  it("moves a whole container's children when the container itself is pushed down", () => {
    const cache = createQuireLeafFlowCache();
    const leaves = createLeaves();
    const lead = { id: "lead", range: { from: -10, to: 0 }, minHeight: 30 };
    const wideInput = (): QuireBlockLayoutInput => createQuireSpannedContainerInput(
      { id: "wide", range: { from: 0, to: 900 }, minHeight: 0 },
      createQuireChildSpanList([span(leaves, 0, 80, 0)], { shift: move, placements: new WeakMap(), work: { placed: 0, arrays: 0 } }));
    const layoutBoth = (leadHeight: number, input: QuireBlockLayoutInput, leafFlowCache?: QuireLeafFlowCache) => layoutQuireBlockContainer({
      id: "container", range: { from: -10, to: 900 }, rect: { x: 10, y: 20, width: 240, height: 0 }, blockHeight: 24, blockGap: 2,
      children: [{ ...lead, minHeight: leadHeight }, input], ...(leafFlowCache === undefined ? {} : { leafFlowCache })
    }).children[1]!;
    layoutBoth(30, wideInput(), cache);
    const pushed = layoutBoth(75, wideInput(), cache);

    expect(cache.snapshot()).toMatchObject({ spanChildren: 80, boxesPlaced: 0 });
    expect(pushed).toEqual(layoutBoth(75, { id: "wide", range: { from: 0, to: 900 }, minHeight: 0, children: leaves }));
  });

  it("lays out dependent children inside kept ranges and resumes after them", () => {
    const cache = createQuireLeafFlowCache();
    const leaves = createLeaves();
    const first = [span(leaves, 0, 12, 0), span(leaves, 12, 2, 0, false), span(leaves, 14, 66, 0)];
    layoutWide(first, cache);

    const dependent = leaves.slice(12, 14).map(leaf => ({ ...leaf }));
    const wide = layoutWide([span(leaves, 0, 12, 0), span(dependent, 0, 2, 0, false), span(leaves, 14, 66, 0)], cache);
    expect(wide).toEqual(layoutPlain(leaves));
    expect(cache.snapshot().spanChildren).toBe(78);
  });

  it("gives the last kept box back its own height when its successor is gone", () => {
    const cache = createQuireLeafFlowCache();
    const leaves = createLeaves();
    layoutWide([span(leaves, 0, 80, 0)], cache);
    // Child 69 added leading distance to box 68; without it box 68 is shorter.
    expect(layoutWide([span(leaves, 0, 69, 0)], cache)).toEqual(layoutPlain(leaves.slice(0, 69)));
  });

  it("does not keep boxes placed under another container geometry", () => {
    const cache = createQuireLeafFlowCache();
    const leaves = createLeaves();
    layoutWide([span(leaves, 0, 80, 0)], cache);
    expect(layoutWide([span(leaves, 0, 80, 0)], cache, 300)).toEqual(layoutPlain(leaves, 300));
    expect(cache.snapshot().spanChildren).toBe(0);
  });

  it("lets document-level collectors visit contributing children without building the child array", () => {
    const cache = createQuireLeafFlowCache();
    const leaves = createLeaves().map((leaf, index): QuireBlockLayoutInput => [7, 50].includes(index)
      ? { ...leaf, sourceAnchors: [{ id: `anchor-${index}`, nodeType: "image", range: { from: leaf.range.from + 1, to: leaf.range.from + 2 }, position: { pos: leaf.range.from + 1, bias: 1 }, affinity: "after" }] } as QuireBlockLayoutInput
      : leaf);
    layoutWide([span(leaves, 0, 80, 0)], cache);
    const edited: QuireBlockLayoutInput = { ...leaves[40]!, range: { from: leaves[40]!.range.from, to: leaves[40]!.range.to + 3 } };
    const wide = layoutWide([span(leaves, 0, 40, 0), span([edited], 0, 1, 0), span(leaves, 41, 39, 3)], cache);

    const visited: unknown[] = [];
    visitQuireContributingChildBoxes(wide, (child) => visited.push([child.id, child.range.from, child.sourceAnchors?.[0]?.position.pos]));
    expect(visited).toEqual([["leaf-7", 70, 71], ["leaf-50", 503, 504]]);
    expect(cache.snapshot()).toMatchObject({ boxesPlaced: 1, boxArrays: 0 });
  });
});

/**
 * @returns Eighty leaf inputs of ten positions each whose spacing collapses differently between neighbours.
 */
function createLeaves(): QuireBlockLayoutInput[] {
  return Array.from({ length: 80 }, (_, index): QuireBlockLayoutInput => ({
    id: `leaf-${index}`,
    range: { from: index * 10, to: index * 10 + 10 },
    minHeight: 20 + (index % 4),
    ...(index % 3 === 0 ? { spacingBefore: 14 } : {}),
    spacingAfter: index % 2 === 0 ? 6 : 0,
    ...(index % 7 === 0 ? { blockStartInset: 3 } : {})
  }));
}

/**
 * @param leaf - Leaf input.
 * @param delta - Document-position delta.
 * @returns The leaf at the moved position.
 */
function move(leaf: QuireBlockLayoutInput, delta: number): QuireBlockLayoutInput {
  return {
    ...leaf,
    range: { from: leaf.range.from + delta, to: leaf.range.to + delta },
    ...(leaf.sourceAnchors === undefined ? {} : {
      sourceAnchors: leaf.sourceAnchors.map(anchor => ({
        ...anchor,
        range: { from: anchor.range.from + delta, to: anchor.range.to + delta },
        position: { ...anchor.position, pos: anchor.position.pos + delta }
      }))
    })
  };
}

/**
 * @param leaf - Leaf input.
 * @param index - Its current index in the container.
 * @returns The leaf under the id of that index.
 */
function rename(leaf: QuireBlockLayoutInput, index: number): QuireBlockLayoutInput {
  return { ...leaf, id: `leaf-${index}` };
}

/**
 * @param source - Origin inputs.
 * @param sourceStart - First origin index.
 * @param count - Number of children.
 * @param positionDelta - Position delta of the run.
 * @param stable - Whether the run holds stable leaves.
 * @returns Run over the origin inputs.
 */
function span(
  source: readonly QuireBlockLayoutInput[], sourceStart: number, count: number, positionDelta: number, stable = true
): QuireChildSpan<QuireBlockLayoutInput> {
  return { source, sourceStart, count, positionDelta, flowDelta: 0, indexDelta: 0, stable };
}

/**
 * Lays out a container whose children are held as spans.
 * @param spans - Child runs in source order.
 * @param leafFlowCache - Cache carried across frames, absent for a one-shot layout.
 * @param width - Inline size of the flow.
 * @returns The wide container box.
 */
function layoutWide(spans: readonly QuireChildSpan<QuireBlockLayoutInput>[], leafFlowCache?: QuireLeafFlowCache, width = 240): QuireLayoutBox {
  const list = createQuireChildSpanList(spans, {
    shift: (leaf, delta, _flow, indexDelta, index) => indexDelta === 0 ? move(leaf, delta) : rename(move(leaf, delta), index),
    placements: new WeakMap(), work: { placed: 0, arrays: 0 }
  });
  return layout(createQuireSpannedContainerInput({ id: "wide", range: { from: 0, to: 900 }, minHeight: 0 }, list), leafFlowCache, width);
}

/**
 * Lays out the same container with a plain child array and no cache.
 * @param children - Children at their current positions.
 * @param width - Inline size of the flow.
 * @returns The reference container box.
 */
function layoutPlain(children: readonly QuireBlockLayoutInput[], width = 240): QuireLayoutBox {
  return layout({ id: "wide", range: { from: 0, to: 900 }, minHeight: 0, children }, undefined, width);
}

/**
 * @param input - Container input.
 * @param leafFlowCache - Optional cache carried across frames.
 * @param width - Inline size of the flow.
 * @returns The container's box inside a one-child parent flow.
 */
function layout(input: QuireBlockLayoutInput, leafFlowCache: QuireLeafFlowCache | undefined, width: number): QuireLayoutBox {
  return layoutQuireBlockContainer({
    id: "container",
    range: { from: 0, to: 900 },
    rect: { x: 10, y: 20, width, height: 0 },
    blockHeight: 24,
    blockGap: 2,
    children: [input],
    ...(leafFlowCache === undefined ? {} : { leafFlowCache })
  }).children[0]!;
}
