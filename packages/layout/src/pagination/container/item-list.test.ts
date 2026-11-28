import { describe, expect, it } from "vitest";
import { createQuirePaginationCheckpointStore } from "../cache";
import type { QuirePageGeometry } from "../geometry";
import { driveQuireMeasuredContainerPages } from "../page-driver";
import { createQuireListedMeasuredContainer, readQuireMeasuredItemList } from "./item-list";
import type { QuireMeasuredContainer, QuireMeasuredContainerItem } from "./types";

/** Page geometry holding ten 10px lines. */
const pageGeometry: QuirePageGeometry = {
  pageRect: { x: 0, y: 0, width: 100, height: 110 },
  bodyRect: { x: 0, y: 0, width: 100, height: 105 }
};

/**
 * @param count - Number of 10px lines.
 * @param shiftFrom - First line whose document positions are one further along.
 * @returns One item per line, two lines per paragraph.
 */
function lines(count: number, shiftFrom = count): QuireMeasuredContainerItem[] {
  return Array.from({ length: count }, (_, index) => {
    const from = index + 1 + (index >= shiftFrom ? 1 : 0);
    return { id: `line-${index}`, range: { from, to: from + 1 }, flowTop: index * 10, flowBottom: index * 10 + 10, height: 10, canSplit: false, group: `p${index >> 1}` };
  });
}

/**
 * @param items - Items the list hands out.
 * @returns Container read through a list, with the indexes read and the number of complete arrays built.
 */
function listed(items: readonly QuireMeasuredContainerItem[]): { container: QuireMeasuredContainer; read: Set<number>; work: { arrays: number } } {
  const read = new Set<number>();
  const work = { arrays: 0 };
  const container = createQuireListedMeasuredContainer(
    { id: "body", range: { from: 1, to: items.at(-1)!.range.to } },
    { length: items.length, at(index) { read.add(index); return items[index]; } },
    () => { work.arrays += 1; }
  );
  return { container, read, work };
}

describe("measured container read through a list", () => {
  it("paginates like the same items in an array", () => {
    const items = lines(400);
    const { container, work } = listed(items);
    expect(driveQuireMeasuredContainerPages({ container, pageGeometry }).fragments)
      .toEqual(driveQuireMeasuredContainerPages({ container: { id: "body", range: container.range, items }, pageGeometry }).fragments);
    expect(work.arrays).toBe(0);
  });

  it("reads the driven page and the anchors of the other pages after an edit", () => {
    const store = createQuirePaginationCheckpointStore();
    const options = { pageGeometry, paginationCheckpointStore: store, paginationGeometryKey: "fixture" };
    driveQuireMeasuredContainerPages({ ...options, container: listed(lines(400)).container });

    // One character is typed into the sixth page; everything behind it moves one position.
    const typed = lines(400, 56);
    const { container, read, work } = listed(typed);
    const pages = driveQuireMeasuredContainerPages({ ...options, container, dirtyRange: { from: 56, to: 57 } }).fragments;
    expect(pages).toEqual(driveQuireMeasuredContainerPages({ container: { id: "body", range: container.range, items: typed }, pageGeometry }).fragments);
    expect(store.snapshot()).toMatchObject({ prefixPagesReused: 5, suffixPagesReused: 34 });
    // Forty pages hold ten lines each: the driven page is read whole, every other page at its edges.
    expect(read.size).toBeLessThanOrEqual(10 + 39 * 3 + 4);
    expect(work.arrays).toBe(0);
  });

  it("builds the complete array once when it is asked for", () => {
    const items = lines(20);
    const { container, work } = listed(items);
    expect(readQuireMeasuredItemList(container).length).toBe(20);
    expect(work.arrays).toBe(0);
    expect(structuredClone(container)).toEqual({ id: "body", range: container.range, items });
    expect(container.items).toBe(container.items);
    expect(work.arrays).toBe(1);
  });
});
