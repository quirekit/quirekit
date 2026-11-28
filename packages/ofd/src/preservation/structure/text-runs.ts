import type { SourceBase } from "../model/types";
import { nextSourceObjectId } from "./documents";
import { sourceChild } from "../xml/parse";
import { planSourceTextObjects, type SourceTextPlan } from "./objects";
import type { OFDReplaceTextObjectsChange, OFDStructureChange } from "./types";

/**
 * Prepares consecutive text group replacements against one graph, so their pages are written and read once instead of
 * after every replacement. A replacement joins the run only while applying it on the graph before the run gives the
 * same bytes as applying it after the earlier ones: it names no drawing an earlier one replaced or created, its edits
 * do not overlap theirs, and it belongs to the same Document. Edits may touch: an insertion where a replaced drawing
 * begins lands before the replacement either way, which writing reproduces. New object IDs continue from the
 * highest ID the earlier replacements used, as the next object ID would after each of them; this holds while the
 * Document's MaxUnitID covers every object ID.
 * @param base - Graph before the run.
 * @param changes - Ordered structural operations.
 * @param start - Index of the first replacement.
 * @returns Plans of the run and the index after it, or undefined when fewer than two replacements can run together.
 */
export function planSourceTextRun(
  base: SourceBase,
  changes: readonly OFDStructureChange[],
  start: number
): { readonly plans: readonly SourceTextPlan[]; readonly end: number } | undefined {
  const first = changes[start];
  const second = changes[start + 1];

  if (first?.type !== "replace-text-objects" || second?.type !== "replace-text-objects") {
    return undefined;
  }

  const documentPath = base.objects.get(first.anchorKey)?.object.documentPath;

  if (!documentPath) {
    return undefined;
  }

  const plans: SourceTextPlan[] = [];
  const removed = new Set<string>();
  const spans = new Map<string, { start: number; end: number }[]>();
  // With MaxUnitID below an existing ID, removing that object lowers the next ID; such Documents apply one by one.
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
  for (; end < changes.length; end++) {
    const change = changes[end]!;

    if (
      change.type !== "replace-text-objects" ||
      !independent(base, change, documentPath, removed)
    ) {
      break;
    }

    const plan = planSourceTextObjects(base, change, next);
    const taken = spans.get(plan.pagePath) ?? [];

    if (plan.edits.some(edit => taken.some(span => overlaps(edit, span)))) {
      break;
    }

    plans.push(plan);
    spans.set(plan.pagePath, [
      ...taken,
      ...plan.edits.map(edit => ({ start: edit.start, end: edit.end }))
    ]);

    for (const key of [...change.keys, ...(change.decorationKeys ?? [])]) {
      removed.add(key);
    }

    next = Math.max(next - 1, plan.maximum) + 1;
  }
  return plans.length > 1 ? { plans, end } : undefined;
}

/**
 * @param base - Graph before the run.
 * @param change - Next replacement.
 * @param documentPath - Document of the run.
 * @param removed - Drawings earlier replacements of the run take away.
 * @returns Whether every drawing it names existed before the run and stays, in the run's Document.
 */
function independent(
  base: SourceBase,
  change: OFDReplaceTextObjectsChange,
  documentPath: string,
  removed: ReadonlySet<string>
): boolean {
  if (!Array.isArray(change.keys) || !Array.isArray(change.objects)) {
    return false;
  }
  const names = [
    change.anchorKey,
    ...change.keys,
    ...(change.decorationKeys ?? []),
    ...change.objects.map(object => object?.templateKey)
  ];
  return names.every(
    key =>
      typeof key === "string" &&
      !removed.has(key) &&
      base.objects.get(key)?.object.documentPath === documentPath
  );
}

/**
 * @param a - Page edit.
 * @param b - Page edit.
 * @returns Whether the ranges overlap, or one is an insertion strictly inside the other.
 */
function overlaps(
  a: { readonly start: number; readonly end: number },
  b: { readonly start: number; readonly end: number }
): boolean {
  return (
    (a.start < b.end && b.start < a.end) ||
    (a.start === a.end && b.start < a.start && a.start < b.end) ||
    (b.start === b.end && a.start < b.start && b.start < a.end)
  );
}
