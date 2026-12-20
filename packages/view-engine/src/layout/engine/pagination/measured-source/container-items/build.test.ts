import { readQuireMeasuredItemList } from "@quirekit/layout/pagination";
import { describe, expect, it } from "vitest";
import { createQuireMeasuredSourceCache } from "../../../../cache";
import { createQuireLeafFlowCache } from "../../../../cache/leaf-flow";
import type { QuireLeafFlowCache } from "../../../../cache/leaf-flow";
import { createQuireSpannedContainerInput } from "../../../../spans";
import { createQuireChildSpanList, type QuireChildSpan } from "@quirekit/layout/block-flow";
import { layoutQuireBlockContainer } from "../../../block";
import type { QuireBlockLayoutInput } from "../../../block-types";
import type { QuireLayoutBox } from "../../../types";
import { buildQuireBodyMeasuredContainer } from "../../measured-source";

describe("measured items of a spanned container", () => {
  it("measures spanned children exactly like a plain child array", () => {
    const leaves = createLeaves();
    expect(buildQuireBodyMeasuredContainer([layoutWide([span(leaves, 0, 80, 0)])], createQuireMeasuredSourceCache()))
      .toEqual(buildQuireBodyMeasuredContainer([layoutPlain(leaves)]));
  });

  it("keeps the items of unchanged children without placing their boxes", () => {
    const measured = createQuireMeasuredSourceCache();
    const flow = createQuireLeafFlowCache();
    const leaves = createLeaves();
    buildQuireBodyMeasuredContainer([layoutWide([span(leaves, 0, 80, 0)], flow)], measured);
    const before = measured.snapshot();

    // Child 40 grows by three positions; the children after it only move.
    const edited: QuireBlockLayoutInput = { ...leaves[40]!, range: { from: leaves[40]!.range.from, to: leaves[40]!.range.to + 3 } };
    const wide = layoutWide([span(leaves, 0, 40, 0), span([edited], 0, 1, 0), span(leaves, 41, 39, 3)], flow);
    const container = buildQuireBodyMeasuredContainer([wide], measured);
    const after = measured.snapshot();

    // The edited child and the box ahead of it, which block flow handed over as
    // a new object, are measured; every other child keeps its items.
    expect(after.containerChildrenKept! - before.containerChildrenKept!).toBe(78);
    expect(after.containerChildrenMeasured! - before.containerChildrenMeasured!).toBe(2);
    expect(flow.snapshot()).toMatchObject({ boxesPlaced: 0, boxArrays: 0 });

    const current = [...leaves.slice(0, 40), edited, ...leaves.slice(41).map(leaf => move(leaf, 3))];
    expect(container).toEqual(buildQuireBodyMeasuredContainer([layoutPlain(current)]));
    // Unmoved items are the previous objects; moved ones are new.
    const first = buildQuireBodyMeasuredContainer([layoutWide([span(leaves, 0, 80, 0)])]);
    expect(container.items[10]!.range).toEqual(first.items[10]!.range);
    expect(container.items[60]!.range.from).toBe(first.items[60]!.range.from + 3);
  });

  it("generates a kept item only when it is read", () => {
    const measured = createQuireMeasuredSourceCache();
    const flow = createQuireLeafFlowCache();
    const leaves = createLeaves();
    const first = buildQuireBodyMeasuredContainer([layoutWide([span(leaves, 0, 80, 0)], flow)], measured);
    const firstItems = readQuireMeasuredItemList(first);

    const edited: QuireBlockLayoutInput = { ...leaves[40]!, range: { from: leaves[40]!.range.from, to: leaves[40]!.range.to + 3 } };
    const wide = layoutWide([span(leaves, 0, 40, 0), span([edited], 0, 1, 0), span(leaves, 41, 39, 3)], flow);
    const container = buildQuireBodyMeasuredContainer([wide], measured);
    const items = readQuireMeasuredItemList(container);
    expect(items.length).toBe(firstItems.length);
    // Building the container generated nothing: the 39 children behind the edit are one moved run.
    expect(measured.snapshot()).toMatchObject({ containerItemsPlaced: 0, containerItemArrays: 0 });

    // An item ahead of the edit is the measured object; one behind it is generated once.
    expect(items.at(10)).toBe(firstItems.at(10));
    const moved = items.at(60)!;
    expect(moved.range.from).toBe(firstItems.at(60)!.range.from + 3);
    expect(items.at(60)).toBe(moved);
    expect(measured.snapshot()).toMatchObject({ containerItemsPlaced: 1, containerItemArrays: 0 });

    // The complete array is the compatibility view: it generates every item, once.
    const current = [...leaves.slice(0, 40), edited, ...leaves.slice(41).map(leaf => move(leaf, 3))];
    expect(container.items).toEqual(buildQuireBodyMeasuredContainer([layoutPlain(current)]).items);
    expect(container.items[60]).toBe(moved);
    expect(measured.snapshot().containerItemArrays).toBe(1);
  });

  it("keeps the items below a child that changed height and moves them in the flow", () => {
    const measured = createQuireMeasuredSourceCache();
    const flow = createQuireLeafFlowCache();
    const leaves = createLeaves();
    const first = buildQuireBodyMeasuredContainer([layoutWide([span(leaves, 0, 80, 0)], flow)], measured);
    const before = measured.snapshot();

    const taller: QuireBlockLayoutInput = { ...leaves[30]!, minHeight: 90 };
    const grown = [span(leaves, 0, 30, 0), span([taller], 0, 1, 0), span(leaves, 31, 49, 0)];
    const current = [...leaves.slice(0, 30), taller, ...leaves.slice(31)];
    const container = buildQuireBodyMeasuredContainer([layoutWide(grown, flow)], measured);
    expect(container).toEqual(buildQuireBodyMeasuredContainer([layoutPlain(current)]));
    expect(measured.snapshot().containerChildrenKept! - before.containerChildrenKept!).toBe(78);
    expect(flow.snapshot()).toMatchObject({ boxesPlaced: 0, boxArrays: 0 });
    // Items below the taller child sit 68 pixels lower; those above are the previous objects.
    expect(container.items[60]!.flowTop).toBe(first.items[60]!.flowTop! + 68);
    expect(container.items[10]).toBe(first.items[10]);
  });

  it("keeps the items behind an inserted child under the ids of their current index", () => {
    const measured = createQuireMeasuredSourceCache();
    const flow = createQuireLeafFlowCache();
    const leaves = createLeaves();
    const first = buildQuireBodyMeasuredContainer([layoutWide([span(leaves, 0, 80, 0)], flow)], measured);
    const before = measured.snapshot();

    const added: QuireBlockLayoutInput = { id: "leaf-30", range: { from: 300, to: 304 }, minHeight: 31 };
    const current = [...leaves.slice(0, 30), added, ...leaves.slice(30).map((leaf, index) => ({ ...move(leaf, 4), id: `leaf-${31 + index}` }))];
    const wide = layoutWide([span(leaves, 0, 30, 0), span([added], 0, 1, 0), { ...span(leaves, 30, 50, 4), indexDelta: 1 }], flow);
    const container = buildQuireBodyMeasuredContainer([wide], measured);
    expect(container).toEqual(buildQuireBodyMeasuredContainer([layoutPlain(current)]));

    // The new child and the box ahead of it are measured; the fifty children
    // behind keep their items, renamed and moved, without their boxes being placed.
    const after = measured.snapshot();
    expect(after.containerChildrenKept! - before.containerChildrenKept!).toBe(79);
    expect(after.containerChildrenMeasured! - before.containerChildrenMeasured!).toBe(2);
    expect(flow.snapshot()).toMatchObject({ boxesPlaced: 0, boxArrays: 0 });
    const moved = container.items.find(item => item.id === "leaf-61")!;
    expect(moved.range.from).toBe(first.items.find(item => item.id === "leaf-60")!.range.from + 4);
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
    spacingAfter: index % 2 === 0 ? 6 : 0
  }));
}

/**
 * @param leaf - Leaf input.
 * @param delta - Document-position delta.
 * @returns The leaf at the moved position.
 */
function move(leaf: QuireBlockLayoutInput, delta: number): QuireBlockLayoutInput {
  return { ...leaf, range: { from: leaf.range.from + delta, to: leaf.range.to + delta } };
}

/**
 * @param source - Origin inputs.
 * @param sourceStart - First origin index.
 * @param count - Number of children.
 * @param positionDelta - Position delta of the run.
 * @returns Stable run over the origin inputs.
 */
function span(source: readonly QuireBlockLayoutInput[], sourceStart: number, count: number, positionDelta: number): QuireChildSpan<QuireBlockLayoutInput> {
  return { source, sourceStart, count, positionDelta, flowDelta: 0, indexDelta: 0, stable: true };
}

/**
 * @param spans - Child runs in source order.
 * @param leafFlowCache - Cache carried across frames, absent for a one-shot layout.
 * @returns Box of a container whose children are held as spans.
 */
function layoutWide(spans: readonly QuireChildSpan<QuireBlockLayoutInput>[], leafFlowCache?: QuireLeafFlowCache): QuireLayoutBox {
  const list = createQuireChildSpanList(spans, {
    shift: (leaf, delta, _flow, indexDelta, index) => indexDelta === 0 ? move(leaf, delta) : { ...move(leaf, delta), id: `leaf-${index}` },
    placements: new WeakMap(), work: { placed: 0, arrays: 0 }
  });
  return layout(createQuireSpannedContainerInput({ id: "wide", range: { from: 0, to: 900 }, minHeight: 0 }, list), leafFlowCache);
}

/**
 * @param children - Children at their current positions.
 * @returns Box of the same container laid out from a plain child array without a cache.
 */
function layoutPlain(children: readonly QuireBlockLayoutInput[]): QuireLayoutBox {
  return layout({ id: "wide", range: { from: 0, to: 900 }, minHeight: 0, children }, undefined);
}

/**
 * @param input - Container input.
 * @param leafFlowCache - Optional cache carried across frames.
 * @returns The container's box inside a one-child parent flow.
 */
function layout(input: QuireBlockLayoutInput, leafFlowCache: QuireLeafFlowCache | undefined): QuireLayoutBox {
  return layoutQuireBlockContainer({
    id: "container",
    range: { from: 0, to: 900 },
    rect: { x: 10, y: 20, width: 240, height: 0 },
    blockHeight: 24,
    blockGap: 2,
    children: [input],
    ...(leafFlowCache === undefined ? {} : { leafFlowCache })
  }).children[0]!;
}
