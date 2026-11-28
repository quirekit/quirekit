import { describe, expect, it } from "vitest";
import { appendQuireChildSpan, compactQuireChildSpans, matchQuireChildSpans } from "./build";
import { createQuireChildSpanList } from "./list";
import type { QuireChildSpan, QuireChildSpanListOptions, QuireChildSpanWork } from "./types";

/** Child stand-in holding one document position. */
interface Item {
  /** Document position of the child. */
  readonly at: number;
}

describe("child span list", () => {
  it("places a child only when it is read and keeps origin objects at delta zero", () => {
    const { source, options, work } = createFixture(10);
    const list = createQuireChildSpanList([
      span(source, 0, 4, 0),
      span(source, 4, 6, 3)
    ], options);

    expect(list.length).toBe(10);
    expect(list.at(2)).toBe(source[2]);
    expect(work.placed).toBe(0);
    expect(list.at(7)).toEqual({ at: 10 });
    expect(list.at(7)).toBe(list.at(7));
    expect(work).toEqual({ placed: 1, arrays: 0 });
    expect(list.origin(7)).toEqual({ item: source[7], positionDelta: 3, flowDelta: 0, indexDelta: 0, stable: true });
    expect(() => list.at(10)).toThrow(RangeError);
  });

  it("places a child that moved only in the flow and remembers both deltas", () => {
    const source: Item[] = [{ at: 0 }, { at: 1 }];
    const calls: unknown[] = [];
    const options = {
      shift: (item: Item, positionDelta: number, flowDelta: number) => { calls.push([item.at, positionDelta, flowDelta]); return { at: item.at + positionDelta }; },
      placements: new WeakMap(), work: { placed: 0, arrays: 0 }
    };
    const lowered = createQuireChildSpanList([{ ...span(source, 0, 2, 0), flowDelta: 12 }], options);
    expect(lowered.at(1)).not.toBe(source[1]);
    expect(lowered.at(1)).toBe(lowered.at(1));
    // The same document position at another flow position is another placement.
    const lower = createQuireChildSpanList([{ ...span(source, 0, 2, 0), flowDelta: 30 }], options);
    expect(lower.at(1)).not.toBe(lowered.at(1));
    expect(calls).toEqual([[1, 0, 12], [1, 0, 30], [1, 0, 12]]);
    expect(lowered.origin(1).flowDelta).toBe(12);
  });

  it("places a child whose index changed, passing the index delta and its current index", () => {
    const source: Item[] = [{ at: 0 }, { at: 1 }, { at: 2 }];
    const calls: unknown[] = [];
    const options = {
      shift: (item: Item, positionDelta: number, _flow: number, indexDelta: number, index: number) => {
        calls.push([item.at, indexDelta, index]);
        return { at: item.at + positionDelta };
      },
      placements: new WeakMap(), work: { placed: 0, arrays: 0 }
    };
    // Two children were inserted ahead of the run without moving it in the document.
    const fresh: Item[] = [{ at: 50 }, { at: 51 }];
    const list = createQuireChildSpanList([span(fresh, 0, 2, 0), { ...span(source, 0, 3, 0), indexDelta: 2 }], options);
    expect(list.at(3)).not.toBe(source[1]);
    expect(list.at(3)).toBe(list.at(3));
    expect(list.toArray()[4]).toEqual({ at: 2 });
    expect(calls).toEqual([[1, 2, 3], [0, 2, 2], [2, 2, 4]]);
    expect(list.origin(4).indexDelta).toBe(2);

    // Runs that continue one origin array at another index delta stay apart.
    const spans: QuireChildSpan<Item>[] = [];
    appendQuireChildSpan(spans, span(source, 0, 1, 0));
    appendQuireChildSpan(spans, { ...span(source, 1, 2, 0), indexDelta: -1 });
    expect(spans).toHaveLength(2);
  });

  it("builds the complete array once, equal to reading every index", () => {
    const { source, options, work } = createFixture(6);
    const list = createQuireChildSpanList([span(source, 0, 2, 0), span(source, 2, 4, 5)], options);
    const expected = Array.from({ length: 6 }, (_, index) => list.at(index));

    expect(list.peekArray()).toBeUndefined();
    const array = list.toArray();
    expect(array).toEqual(expected);
    array.forEach((item, index) => expect(item).toBe(expected[index]));
    expect(list.toArray()).toBe(array);
    expect(list.peekArray()).toBe(array);
    expect(work.arrays).toBe(1);
  });

  it("keeps the object of an unchanged placement across lists of one owner", () => {
    const { source, options, work } = createFixture(4);
    const first = createQuireChildSpanList([span(source, 0, 4, 2)], options);
    const second = createQuireChildSpanList([span(source, 0, 4, 2)], options);
    const third = createQuireChildSpanList([span(source, 0, 4, 3)], options);

    const placed = first.at(1);
    expect(second.at(1)).toBe(placed);
    // Only the latest placement of an origin object is remembered.
    const moved = third.at(1);
    expect(moved).not.toBe(placed);
    expect(moved).toEqual({ at: 4 });
    expect(work.placed).toBe(2);
  });

  it("visits the parts of runs covering a child range", () => {
    const { source, options } = createFixture(12);
    const list = createQuireChildSpanList([span(source, 0, 4, 0), span(source, 4, 4, 1, false), span(source, 8, 4, 2)], options);
    const parts: unknown[] = [];
    list.visitRange(2, 10, (run, offset, count, index) => parts.push([run.positionDelta, offset, count, index]));
    expect(parts).toEqual([[0, 2, 2, 2], [1, 0, 4, 4], [2, 0, 2, 8]]);
    list.visitRange(5, 5, () => parts.push("empty"));
    expect(parts).toHaveLength(3);
  });

  it("merges runs that continue the same origin array", () => {
    const { source } = createFixture(8);
    const spans: QuireChildSpan<Item>[] = [];
    appendQuireChildSpan(spans, span(source, 0, 3, 1));
    appendQuireChildSpan(spans, span(source, 3, 2, 1));
    appendQuireChildSpan(spans, span(source, 5, 0, 1));
    appendQuireChildSpan(spans, span(source, 5, 1, 2));
    appendQuireChildSpan(spans, span(source, 6, 2, 2, false));
    expect(spans).toEqual([span(source, 0, 5, 1), span(source, 5, 1, 2), span(source, 6, 2, 2, false)]);
  });

  it("matches the child ranges two lists hold as the same stable origin objects", () => {
    const { source, options } = createFixture(20);
    const fresh: Item[] = [{ at: 100 }];
    const previous = createQuireChildSpanList([span(source, 0, 8, 0), span(source, 8, 2, 0, false), span(source, 10, 10, 2)], options);
    // Child 4 was collected again, children 8..9 are dependent, the tail moved by one more position.
    const current = createQuireChildSpanList([
      span(source, 0, 4, 0), span(fresh, 0, 1, 0), span(source, 5, 3, 1), span(source, 8, 2, 0, false), span(source, 10, 10, 3)
    ], options);
    expect(matchQuireChildSpans(current, previous)).toEqual([
      { start: 0, end: 4, previousStart: 0, positionDelta: 0, flowDelta: 0 },
      { start: 5, end: 8, previousStart: 5, positionDelta: 1, flowDelta: 0 },
      { start: 10, end: 20, previousStart: 10, positionDelta: 1, flowDelta: 0 }
    ]);

    // A run that only moved in the flow matches with that flow delta.
    const lowered = createQuireChildSpanList([span(source, 0, 8, 0), span(source, 8, 2, 0, false), { ...span(source, 10, 10, 2), flowDelta: 24 }], options);
    expect(matchQuireChildSpans(lowered, previous)).toEqual([
      { start: 0, end: 8, previousStart: 0, positionDelta: 0, flowDelta: 0 },
      { start: 10, end: 20, previousStart: 10, positionDelta: 0, flowDelta: 24 }
    ]);
  });

  it("matches the same objects at another index, reporting where they were", () => {
    const { source, options } = createFixture(20);
    const fresh: Item[] = [{ at: 100 }, { at: 101 }];
    const previous = createQuireChildSpanList([span(source, 0, 8, 0), span(source, 8, 2, 0, false), span(source, 10, 10, 2)], options);

    // A child was inserted after child 2: everything behind it sits one index later.
    const inserted = createQuireChildSpanList([
      span(source, 0, 3, 0), span(fresh, 0, 1, 0),
      { ...span(source, 3, 5, 4), indexDelta: 1 }, span(fresh, 1, 1, 0, false), span(fresh, 1, 1, 0, false),
      { ...span(source, 10, 10, 6), indexDelta: 1 }
    ], options);
    expect(matchQuireChildSpans(inserted, previous)).toEqual([
      { start: 0, end: 3, previousStart: 0, positionDelta: 0, flowDelta: 0 },
      { start: 4, end: 9, previousStart: 3, positionDelta: 4, flowDelta: 0 },
      { start: 11, end: 21, previousStart: 10, positionDelta: 4, flowDelta: 0 }
    ]);

    // Children 3..5 were removed: the ranges on both sides are neighbours now
    // but were not before, so they stay two matches although their deltas could agree.
    const removed = createQuireChildSpanList([
      span(source, 0, 3, 0), { ...span(source, 6, 2, 0), indexDelta: -3 }, span(source, 8, 2, 0, false),
      { ...span(source, 10, 10, 2), indexDelta: -3 }
    ], options);
    expect(matchQuireChildSpans(removed, previous)).toEqual([
      { start: 0, end: 3, previousStart: 0, positionDelta: 0, flowDelta: 0 },
      { start: 3, end: 5, previousStart: 6, positionDelta: 0, flowDelta: 0 },
      { start: 7, end: 17, previousStart: 10, positionDelta: 0, flowDelta: 0 }
    ]);

    // Dependent runs never match, wherever they sit.
    expect(matchQuireChildSpans(createQuireChildSpanList([span(source, 8, 2, 0, false)], options), previous)).toEqual([]);
  });

  it("rebuilds fragmented stable runs once their seams pass the limit", () => {
    const { source } = createFixture(6000);
    const few = Array.from({ length: 2000 }, (_, index) => span(source, index * 2, 2, index));
    expect(compactQuireChildSpans(few, () => source[0]!)).toBe(few);

    // 2999 two-child stable runs with distinct deltas, then one dependent child.
    const fragmented = Array.from({ length: 2999 }, (_, index) => span(source, index * 2, 2, index));
    fragmented.push(span(source, 5998, 1, 0, false), span(source, 5999, 1, 7));
    const compacted = compactQuireChildSpans(fragmented, (run, offset) => ({ at: run.source[run.sourceStart + offset]!.at + run.positionDelta }));
    expect(compacted.map(run => [run.count, run.positionDelta, run.stable])).toEqual([[5998, 0, true], [1, 0, false], [1, 7, true]]);
    expect(compacted[0]!.source[5]).toEqual({ at: 7 });
  });
});

/**
 * @param count - Number of origin objects.
 * @returns Origin array, list options that shift a position, and their counters.
 */
function createFixture(count: number): {
  readonly source: readonly Item[];
  readonly options: QuireChildSpanListOptions<Item>;
  readonly work: QuireChildSpanWork;
} {
  const work = { placed: 0, arrays: 0 };
  return {
    source: Array.from({ length: count }, (_, index) => ({ at: index })),
    options: { shift: (item, delta) => ({ at: item.at + delta }), placements: new WeakMap(), work },
    work
  };
}

/**
 * @param source - Origin array.
 * @param sourceStart - First origin index.
 * @param count - Number of children.
 * @param positionDelta - Position delta of the run.
 * @param stable - Whether the run holds stable leaves.
 * @returns Run over the origin array.
 */
function span(source: readonly Item[], sourceStart: number, count: number, positionDelta: number, stable = true): QuireChildSpan<Item> {
  return { source, sourceStart, count, positionDelta, flowDelta: 0, indexDelta: 0, stable };
}
