import type { QuireSpanOriginIndex } from "./types";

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
