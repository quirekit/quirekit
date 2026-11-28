import type { SourceBase } from "../model/types";
import { sourceChild } from "../xml/parse";
import type { SourceEdit } from "../xml/types";
import { nextSourceObjectId } from "./documents";
import { planSourceGridInsertion, planSourceSharedImageInsertion } from "./graphics";
import { planSourceGrid } from "./grid";
import { planSourceRectangles } from "./rectangles";
import { planSourceStrokes } from "./strokes/write";
import type { SourceGraphicPlan } from "./graphic-plan";
import type { OFDInsertSharedImageChange, OFDStructureChange } from "./types";

/** Drawing operations that only edit their page and the Document's MaxUnitID, so several can be written at once. */
type GraphicChange =
  | Extract<
      OFDStructureChange,
      { type: "insert-grid" | "set-grid" | "replace-strokes" | "replace-rectangles" }
    >
  | SharedImageChange;
/** An image drawing an existing document resource after an anchor; one placed by page is written on its own. */
type SharedImageChange = OFDInsertSharedImageChange & { readonly anchorKey: string };

/**
 * Prepares consecutive grid and drawing operations against one graph, so their pages are written and read once instead
 * of after every operation; writing a document's tables inserts a grid, sets it and draws its borders and fills, one
 * operation each. An operation joins the run only while preparing it on the graph before the run gives the bytes it
 * would give after the earlier ones: every drawing it names existed before the run, no earlier operation replaced or
 * edited it or anchored to it, its edits do not overlap theirs, and it belongs to the same Document. New object IDs are
 * checked against the next free ID as it stands after the earlier operations; this holds while the Document's
 * MaxUnitID covers every object ID.
 * @param base - Graph before the run.
 * @param changes - Ordered structural operations.
 * @param start - Index of the first operation.
 * @returns Prepared operations and the index after the run, or undefined when fewer than two can run together.
 */
export function planSourceGraphicRun(
  base: SourceBase,
  changes: readonly OFDStructureChange[],
  start: number
): { readonly plans: readonly SourceGraphicPlan[]; readonly end: number } | undefined {
  if (!graphic(changes[start]) || !graphic(changes[start + 1])) {
    return undefined;
  }

  const documentPath = base.objects.get(named(changes[start] as GraphicChange)[0]!)?.object
    .documentPath;

  if (!documentPath) {
    return undefined;
  }

  const declared = Number(
    sourceChild(
      sourceChild(base.xml.get(documentPath)!.root, "CommonData")!,
      "MaxUnitID"
    )?.text.trim()
  );
  let next = nextSourceObjectId(base, documentPath);
  let end = start;

  if (next !== declared + 1) {
    return undefined;
  }

  const plans: SourceGraphicPlan[] = [];
  const spans = new Map<string, SourceEdit[]>();
  const touched = new Set<string>();
  const used = new Set<string>();

  for (; end < changes.length; end++) {
    const change = changes[end];
    if (!graphic(change)) {
      break;
    }

    const names = named(change);
    const changed = edited(change);

    if (
      names.some(
        key =>
          typeof key !== "string" ||
          touched.has(key) ||
          base.objects.get(key)?.object.documentPath !== documentPath
      ) ||
      changed.some(key => used.has(key))
    ) {
      break;
    }

    let plan: SourceGraphicPlan;

    try {
      plan = prepare(base, change, next);
    } catch {
      break;
    }

    const taken = spans.get(plan.pagePath) ?? [];

    if (plan.edits.some(edit => taken.some(other => overlaps(edit, other)))) {
      break;
    }

    plans.push(plan);
    spans.set(plan.pagePath, [...taken, ...plan.edits]);

    for (const key of changed) {
      touched.add(key);
    }
    for (const key of names) {
      used.add(key);
    }
    if (plan.maximum !== undefined) {
      next = Math.max(next - 1, plan.maximum) + 1;
    }
  }
  return plans.length > 1 ? { plans, end } : undefined;
}

/**
 * @param change - Operation, if any.
 * @returns Whether it can join a drawing run.
 */
function graphic(change: OFDStructureChange | undefined): change is GraphicChange {
  return (
    change?.type === "insert-grid" ||
    change?.type === "set-grid" ||
    change?.type === "replace-strokes" ||
    change?.type === "replace-rectangles" ||
    (change?.type === "insert-image" &&
      change.resourceId !== undefined &&
      change.anchorKey !== undefined)
  );
}

/**
 * @param change - Operation.
 * @returns Every existing drawing it names: its anchor or edited grid, and those it replaces.
 */
function named(change: GraphicChange): readonly string[] {
  if (change.type === "set-grid") {
    return [change.key];
  }
  if (change.type === "insert-grid" || change.type === "insert-image") {
    return [change.anchorKey];
  }
  return [
    change.anchorKey,
    ...(Array.isArray(change.keys) ? change.keys : [undefined as unknown as string])
  ];
}

/**
 * @param change - Operation.
 * @returns Existing drawings it edits or removes.
 */
function edited(change: GraphicChange): readonly string[] {
  if (change.type === "set-grid") {
    return [change.key];
  }
  if (change.type === "insert-grid" || change.type === "insert-image") {
    return [];
  }
  return Array.isArray(change.keys) ? change.keys : [];
}

/**
 * @param base - Graph before the run.
 * @param change - Operation.
 * @param first - Next free object ID after the earlier ones.
 * @returns Prepared operation.
 */
function prepare(base: SourceBase, change: GraphicChange, first: number): SourceGraphicPlan {
  if (change.type === "insert-grid") {
    return planSourceGridInsertion(base, change, first);
  }
  if (change.type === "insert-image") {
    return planSourceSharedImageInsertion(base, change, first);
  }
  if (change.type === "set-grid") {
    return planSourceGrid(base, change);
  }
  return change.type === "replace-strokes"
    ? planSourceStrokes(base, change, first)
    : planSourceRectangles(base, change, first);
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
