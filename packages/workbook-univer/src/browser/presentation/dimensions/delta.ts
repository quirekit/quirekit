import type { WorkbookDimensionSpan } from "@quirekit/workbook";

/**
 * @param before - Ordered, disjoint previous overrides.
 * @param after - Ordered, disjoint committed overrides.
 * @returns Size differences by logical interval. An omitted size restores imported or default sizing.
 */
export function gridDimensionSizeDeltas(before: readonly WorkbookDimensionSpan[],
  after: readonly WorkbookDimensionSpan[]): readonly WorkbookDimensionSpan[] {
  if (before === after) return [];
  const changes: WorkbookDimensionSpan[] = [];
  let a = 0, b = 0;
  let position = Math.min(before[0]?.first ?? Infinity, after[0]?.first ?? Infinity);
  // Walk boundaries in either plan. Uncovered positions inherit the source size.
  while (Number.isFinite(position)) {
    const previous = before[a], next = after[b];
    const activeBefore = previous && previous.first <= position ? previous : undefined;
    const activeAfter = next && next.first <= position ? next : undefined;
    const end = Math.min(activeBefore ? activeBefore.last + 1 : previous?.first ?? Infinity,
      activeAfter ? activeAfter.last + 1 : next?.first ?? Infinity);
    if (activeBefore?.size !== activeAfter?.size) {
      const size = activeAfter?.size;
      const preceding = changes.at(-1);
      if (preceding && preceding.last + 1 === position && preceding.size === size) {
        changes[changes.length - 1] = { ...preceding, last: end - 1 };
      } else changes.push({ first: position, last: end - 1, size });
    }
    if (activeBefore?.last === end - 1) a++;
    if (activeAfter?.last === end - 1) b++;
    position = end;
  }
  return changes;
}
