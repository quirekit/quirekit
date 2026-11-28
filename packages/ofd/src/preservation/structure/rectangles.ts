import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { sameSourceDrawingContext } from "./context";
import { editableSourceDocument, nextSourceObjectId } from "./documents";
import { serializeSourceTextRectangle, sourceTextRGBSpace } from "./text-paint";
import type { OFDReplaceRectanglesChange } from "./types";
import { writeSourceGraphicPlan, type SourceGraphicPlan } from "./graphic-plan";

/**
 * Replaces a bounded owned path set without changing the anchor or any text.
 * @param base - Private source graph.
 * @param change - Explicit native ownership and paint.
 * @param entries - Transaction-owned archive entries.
 */
export function replaceSourceRectangles(
  base: SourceBase,
  change: OFDReplaceRectanglesChange,
  entries: Map<string, Uint8Array>
): void {
  const anchor = base.objects.get(change.anchorKey);
  if (!anchor) {
    throw new OFDSourceError("Invalid rectangle replacement.");
  }
  writeSourceGraphicPlan(
    base,
    planSourceRectangles(base, change, nextSourceObjectId(base, anchor.object.documentPath)),
    entries
  );
}

/**
 * Prepares a rectangle replacement without writing it.
 * @param base - Private source graph.
 * @param change - Explicit native ownership and paint.
 * @param first - The Document's next free object ID, below which only replaced IDs may be reused.
 * @returns Page edits and the highest new ID.
 */
export function planSourceRectangles(
  base: SourceBase,
  change: OFDReplaceRectanglesChange,
  first: number
): SourceGraphicPlan {
  const anchor = base.objects.get(change.anchorKey);

  if (
    !anchor ||
    !Array.isArray(change.keys) ||
    !Array.isArray(change.rectangles) ||
    change.rectangles.length > 10_000 ||
    change.keys.length > 10_000 ||
    new Set(change.keys).size !== change.keys.length ||
    change.keys.includes(change.anchorKey)
  ) {
    throw new OFDSourceError("Invalid rectangle replacement.");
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
      throw new OFDSourceError(
        "Rectangle replacement requires editable paths in one drawing context."
      );
    }
    return entry;
  });
  const reused = new Set(replaced.map(entry => entry.object.id));
  const ids = new Set<string>();
  const colorSpace = change.rectangles.length
    ? sourceTextRGBSpace(base, change.anchorKey)
    : undefined;
  let maximum = first - 1;
  const fragments = change.rectangles
    .map(rectangle => {
      const id = Number(rectangle.id);

      if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        String(id) !== rectangle.id ||
        ids.has(rectangle.id) ||
        (!reused.has(rectangle.id) && id < first)
      ) {
        throw new OFDSourceError("Duplicate or reserved rectangle ID.");
      }

      ids.add(rectangle.id);
      maximum = Math.max(maximum, id);
      return serializeSourceTextRectangle({ ...rectangle, layer: "background" }, colorSpace);
    })
    .join("");
  const edits = replaced.map(entry => ({
    start: entry.element.outerStart,
    end: entry.element.outerEnd,
    value: ""
  }));
  edits.push({
    start: anchor.element.outerStart,
    end: anchor.element.outerStart,
    value: fragments
  });
  return {
    pagePath: anchor.object.pagePath,
    documentPath: anchor.object.documentPath,
    edits,
    ...(maximum >= first ? { maximum } : {})
  };
}
