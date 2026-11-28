import type { QuireChildSpanList } from "./types";

/** Index of the origin objects that satisfy one position-independent predicate. */
export interface QuireSpanOriginIndex<Item> {
  /**
   * @param source - Origin array, or a plain child array.
   * @returns Ascending indexes of the objects satisfying the predicate, resolved once per array.
   */
  read(source: readonly Item[]): readonly number[];
  /**
   * Visits the child indexes of a span list whose origin objects satisfy the predicate.
   *
   * @param list - Children of a wide container.
   * @param visit - Receives each matching child index in child order.
   */
  visit(list: QuireChildSpanList<Item>, visit: (index: number) => void): void;
}

/**
 * Creates an index of origin objects by a predicate that does not depend on position.
 *
 * Whether a child owns a table, an inline source or another product is a fact
 * of its origin object, so it is resolved once per origin array. A span list
 * then finds its matching children from its runs without reading the others.
 *
 * @param test - Predicate over an origin object; its result must not depend on the object's position.
 * @returns Index shared by every list that refers to the same origin arrays.
 */
export function createQuireSpanOriginIndex<Item extends object>(test: (item: Item) => boolean): QuireSpanOriginIndex<Item> {
  const indexes = new WeakMap<readonly Item[], readonly number[]>();
  /**
   * @param source - Origin array.
   * @returns Ascending indexes of its matching objects.
   */
  const read = (source: readonly Item[]): readonly number[] => {
    let found = indexes.get(source);
    if (found === undefined) {
      const matching: number[] = [];
      for (let index = 0; index < source.length; index += 1) {
        if (test(source[index]!)) matching.push(index);
      }
      found = matching;
      indexes.set(source, found);
    }
    return found;
  };
  return {
    read,
    visit(list, visit) {
      let start = 0;
      for (const span of list.spans) {
        const known = read(span.source);
        const end = span.sourceStart + span.count;
        let low = 0;
        let high = known.length;
        while (low < high) {
          const middle = (low + high) >> 1;
          if (known[middle]! < span.sourceStart) low = middle + 1;
          else high = middle;
        }
        for (let at = low; at < known.length && known[at]! < end; at += 1) visit(start + known[at]! - span.sourceStart);
        start += span.count;
      }
    }
  };
}
