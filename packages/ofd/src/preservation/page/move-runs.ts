import type { SourceBase } from "../model/types";
import type { OFDStructureChange } from "../structure/types";
import type { SourceEdit } from "../xml/types";
import { planSourceMoveObjects } from "./move";
import type { OFDMoveObjectsChange } from "./types";

/**
 * Plans consecutive moves against one graph, so the pages they touch are written and read once instead of after every
 * move; reflowing a long body moves drawings onto almost every following page. A move joins the run while planning it on
 * the graph before the run gives the edits applying it after the earlier ones would: it moves no drawing an earlier move
 * took, its anchor stays where it was, it declares no resources, and its edits do not overlap theirs on any page.
 * @param base - Graph before the run.
 * @param changes - Ordered structural operations.
 * @param start - Index of the first move.
 * @returns Edits by entry path and the index after the run, or undefined when fewer than two moves can run together.
 */
export function planSourceMoveRun(
  base: SourceBase,
  changes: readonly OFDStructureChange[],
  start: number
):
  | { readonly edits: ReadonlyMap<string, readonly SourceEdit[]>; readonly end: number }
  | undefined {
  if (changes[start]?.type !== "move-objects" || changes[start + 1]?.type !== "move-objects") {
    return undefined;
  }

  const edits = new Map<string, SourceEdit[]>();
  const taken = new Set<string>();
  let end = start;

  for (; end < changes.length; end++) {
    const change = changes[end]!;
    if (change.type !== "move-objects" || !independent(change, taken)) {
      break;
    }

    let plan;

    try {
      plan = planSourceMoveObjects(base, change);
    } catch {
      break;
    }
    if (
      plan.declares ||
      [...plan.edits].some(([path, list]) =>
        list.some(edit => edits.get(path)?.some(other => overlaps(edit, other)))
      )
    ) {
      break;
    }
    for (const [path, list] of plan.edits) {
      edits.set(path, [...(edits.get(path) ?? []), ...list]);
    }
    for (const key of change.keys) {
      taken.add(key);
    }
  }
  return end - start > 1 ? { edits, end } : undefined;
}

/**
 * @param change - Next move.
 * @param taken - Drawings earlier moves of the run take.
 * @returns Whether it moves none of them and is not anchored to one.
 */
function independent(change: OFDMoveObjectsChange, taken: ReadonlySet<string>): boolean {
  return (
    Array.isArray(change.keys) &&
    change.keys.every(key => !taken.has(key)) &&
    (change.afterKey === undefined || !taken.has(change.afterKey))
  );
}

/**
 * Edits apply from the end of the text backwards, so two edits starting at one offset would apply in an order that
 * writing them one after another does not give; they conflict like overlapping ones.
 * @param a - Page edit.
 * @param b - Page edit.
 * @returns Whether the ranges overlap, start together, or one is an insertion strictly inside the other.
 */
function overlaps(a: SourceEdit, b: SourceEdit): boolean {
  return (
    a.start === b.start ||
    (a.start < b.end && b.start < a.end) ||
    (a.start === a.end && b.start < a.start && a.start < b.end) ||
    (b.start === b.end && a.start < b.start && b.start < a.end)
  );
}
