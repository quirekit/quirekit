import type {
  QuireChildSpan,
  QuireChildSpanList,
  QuireChildSpanListOptions,
  QuireChildSpanOrigin
} from "./types";

/**
 * Creates the immutable child list of one wide container.
 *
 * @param spans - Runs in child order; adjacent mergeable runs are expected to be merged already.
 * @param options - Placement services of the list's owner.
 * @returns List that places a child only when it is read.
 */
export function createQuireChildSpanList<Item extends object>(
  spans: readonly QuireChildSpan<Item>[],
  options: QuireChildSpanListOptions<Item>
): QuireChildSpanList<Item> {
  const starts = new Array<number>(spans.length);
  let length = 0;
  for (let index = 0; index < spans.length; index += 1) {
    starts[index] = length;
    length += spans[index]!.count;
  }
  let array: readonly Item[] | undefined;

  /**
   * @param index - Child index inside the list.
   * @returns Index of the run holding the child.
   */
  const findSpan = (index: number): number => {
    if (!Number.isInteger(index) || index < 0 || index >= length) {
      throw new RangeError(`Child index ${index} is outside a span list of ${length} children.`);
    }
    let low = 0;
    let high = spans.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle]! <= index) low = middle;
      else high = middle - 1;
    }
    return low;
  };

  /**
   * Places one child, keeping the object of an unchanged placement.
   *
   * @param span - Run holding the child.
   * @param offset - Offset of the child inside the run.
   * @param index - Child index inside the list.
   * @returns The child at its current position.
   */
  const place = (span: QuireChildSpan<Item>, offset: number, index: number): Item => {
    const item = span.source[span.sourceStart + offset]!;
    const { positionDelta, flowDelta, indexDelta } = span;
    if (positionDelta === 0 && flowDelta === 0 && indexDelta === 0) return item;
    const known = options.placements.get(item);
    if (known?.positionDelta === positionDelta && known.flowDelta === flowDelta && known.indexDelta === indexDelta) {
      return known.item;
    }
    const moved = options.shift(item, positionDelta, flowDelta, indexDelta, index);
    options.placements.set(item, { positionDelta, flowDelta, indexDelta, item: moved });
    options.work.placed += 1;
    return moved;
  };

  return {
    length,
    spans,
    at(index) {
      if (array !== undefined && index >= 0 && index < length) return array[index]!;
      const span = findSpan(index);
      return place(spans[span]!, index - starts[span]!, index);
    },
    origin(index): QuireChildSpanOrigin<Item> {
      const at = findSpan(index);
      const span = spans[at]!;
      return {
        item: span.source[span.sourceStart + index - starts[at]!]!,
        positionDelta: span.positionDelta,
        flowDelta: span.flowDelta,
        indexDelta: span.indexDelta,
        stable: span.stable
      };
    },
    visitRange(from, to, visit) {
      if (to <= from) return;
      for (let at = findSpan(from); at < spans.length && starts[at]! < to; at += 1) {
        const span = spans[at]!;
        const first = Math.max(from, starts[at]!);
        const end = Math.min(to, starts[at]! + span.count);
        visit(span, first - starts[at]!, end - first, first);
      }
    },
    toArray() {
      if (array === undefined) {
        const items = new Array<Item>(length);
        let at = 0;
        for (const span of spans) {
          for (let offset = 0; offset < span.count; offset += 1, at += 1) items[at] = place(span, offset, at);
        }
        array = items;
        options.work.arrays += 1;
      }
      return array;
    },
    peekArray: () => array
  };
}
