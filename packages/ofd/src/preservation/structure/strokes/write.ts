import { OFDSourceError } from "../../error";
import type { SourceBase } from "../../model/types";
import { sameSourceDrawingContext } from "../context";
import { editableSourceDocument, nextSourceObjectId } from "../documents";
import { sourceTextRGBSpace } from "../text-paint";
import { serializeSourceStroke } from "./paint";
import type { OFDReplaceStrokesChange } from "./types";
import { writeSourceGraphicPlan, type SourceGraphicPlan } from "../graphic-plan";

/**
 * Replaces explicit owned strokes without touching the anchor or neighbouring objects.
 * @param base - Source graph.
 * @param change - Complete ownership and paint intent.
 * @param entries - Transaction-owned archive.
 */
export function replaceSourceStrokes(
  base: SourceBase,
  change: OFDReplaceStrokesChange,
  entries: Map<string, Uint8Array>
): void {
  const anchor = base.objects.get(change.anchorKey);
  if (!anchor) {
    throw new OFDSourceError("Invalid stroke replacement.");
  }
  writeSourceGraphicPlan(
    base,
    planSourceStrokes(base, change, nextSourceObjectId(base, anchor.object.documentPath)),
    entries
  );
}

/**
 * Prepares a stroke replacement without writing it.
 * @param base - Source graph.
 * @param change - Complete ownership and paint intent.
 * @param first - The Document's next free object ID, below which only replaced IDs may be reused.
 * @returns Page edits and the highest new ID.
 */
export function planSourceStrokes(
  base: SourceBase,
  change: OFDReplaceStrokesChange,
  first: number
): SourceGraphicPlan {
  const anchor = base.objects.get(change.anchorKey);

  if (
    !anchor ||
    !anchor.object.transformable ||
    !Array.isArray(change.keys) ||
    !Array.isArray(change.paths) ||
    change.paths.length > 5000 ||
    change.keys.length > 5000 ||
    new Set(change.keys).size !== change.keys.length ||
    change.keys.includes(change.anchorKey)
  ) {
    throw new OFDSourceError("Invalid stroke replacement.");
  }

  editableSourceDocument(base, anchor.object.documentPath);
  const replaced = change.keys.map(key => {
    const entry = base.objects.get(key);
    if (
      !entry ||
      entry.object.kind !== "PathObject" ||
      !entry.object.transformable ||
      entry.object.pagePath !== anchor.object.pagePath ||
      !sameSourceDrawingContext(entry.element.parent, anchor.element.parent)
    ) {
      throw new OFDSourceError("Stroke replacement requires paths in one drawing context.");
    }
    return entry;
  });
  const reused = new Set(replaced.map(entry => entry.object.id));
  const ids = new Set<string>();
  const colorSpace = change.paths.length ? sourceTextRGBSpace(base, change.anchorKey) : undefined;
  let maximum = first - 1;
  const fragments = change.paths
    .map(path => {
      const id = Number(path.id);

      if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        String(id) !== path.id ||
        ids.has(path.id) ||
        (!reused.has(path.id) && id < first)
      ) {
        throw new OFDSourceError("Duplicate or reserved stroke ID.");
      }

      ids.add(path.id);
      maximum = Math.max(maximum, id);
      return serializeSourceStroke(path, colorSpace);
    })
    .join("");
  const edits = replaced.map(entry => ({
    start: entry.element.outerStart,
    end: entry.element.outerEnd,
    value: ""
  }));
  edits.push({ start: anchor.element.outerEnd, end: anchor.element.outerEnd, value: fragments });
  return {
    pagePath: anchor.object.pagePath,
    documentPath: anchor.object.documentPath,
    edits,
    ...(maximum >= first ? { maximum } : {})
  };
}
