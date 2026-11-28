import { OFDSourceError } from "../../error";
import type { SourceBase } from "../../model/types";
import { applySourceEdits } from "../../xml/edits";
import { sourceChild } from "../../xml/parse";
import type { SourceEdit } from "../../xml/types";
import { sameSourceDrawingContext } from "../context";
import { sourcePagePlacementEdit } from "../placement";
import { editableSourceDocument, nextSourceObjectId } from "../documents";
import { serializeSourcePath } from "./paint";
import { sourcePageRGBSpace } from "./space";
import type { OFDReplacePathsChange } from "./types";

/**
 * Replaces owned paths after an unchanged anchor, or appends new paths to a page's top layer, reusing replaced IDs
 * or taking new ones above the document maximum.
 * @param base - Source graph.
 * @param change - Complete ownership and paint intent.
 * @param entries - Transaction-owned archive.
 */
export function replaceSourcePaths(
  base: SourceBase,
  change: OFDReplacePathsChange,
  entries: Map<string, Uint8Array>
): void {
  const target = resolveTarget(base, change);

  if (
    !Array.isArray(change.keys) ||
    !Array.isArray(change.paths) ||
    change.paths.length > 1000 ||
    change.keys.length > 1000 ||
    new Set(change.keys).size !== change.keys.length ||
    (change.anchorKey !== undefined && change.keys.includes(change.anchorKey)) ||
    (!target.anchor && !change.paths.length)
  ) {
    throw new OFDSourceError("Invalid path replacement.");
  }

  const document = editableSourceDocument(base, target.documentPath);
  const replaced = change.keys.map(key => {
    const entry = base.objects.get(key);
    if (
      !entry ||
      entry.object.kind !== "PathObject" ||
      !entry.object.transformable ||
      entry.object.pagePath !== target.pagePath ||
      (target.anchor &&
        !sameSourceDrawingContext(entry.element.parent, target.anchor.element.parent))
    ) {
      throw new OFDSourceError("Path replacement requires editable paths in one drawing context.");
    }
    return entry;
  });
  // Step 1: identities are either reused from the replaced set or strictly above the document maximum.
  const first = nextSourceObjectId(base, target.documentPath);
  const reused = new Set(replaced.map(entry => entry.object.id));
  const ids = new Set<string>();
  const colorSpace = change.paths.length
    ? sourcePageRGBSpace(base, target.documentPath, target.pagePath)
    : undefined;
  let maximum = first - 1;
  const fragments = change.paths
    .map(path => {
      const id = Number(path?.id);

      if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        String(id) !== path.id ||
        ids.has(path.id) ||
        (!reused.has(path.id) && id < first)
      ) {
        throw new OFDSourceError("Duplicate or reserved path ID.");
      }

      ids.add(path.id);
      maximum = Math.max(maximum, id);
      return serializeSourcePath(path, colorSpace);
    })
    .join("");
  // Step 2: one page edit removes the owned set and paints the new set after the anchor, or at the end of the top layer,
  // or at the start of the bottom layer.
  const page = base.xml.get(target.pagePath)!;
  const edits: SourceEdit[] = replaced.map(entry => ({
    start: entry.element.outerStart,
    end: entry.element.outerEnd,
    value: ""
  }));

  if (target.anchor) {
    edits.push({
      start: target.anchor.element.outerEnd,
      end: target.anchor.element.outerEnd,
      value: fragments
    });
  } else {
    if (
      change.placement !== undefined &&
      change.placement !== "front" &&
      change.placement !== "back"
    ) {
      throw new OFDSourceError("Invalid path placement.");
    }
    // A page without a usable layer gets a new body layer, whose ID follows the new paths.
    const placed = sourcePagePlacementEdit(
      page,
      change.placement === "back",
      fragments,
      maximum + 1
    );
    edits.push(placed.edit);

    if (placed.createdLayer) {
      maximum++;
    }
  }

  entries.set(target.pagePath, new TextEncoder().encode(applySourceEdits(page.text, edits)));

  if (maximum >= first) {
    const node = sourceChild(sourceChild(document, "CommonData")!, "MaxUnitID")!;
    entries.set(
      target.documentPath,
      new TextEncoder().encode(
        applySourceEdits(base.xml.get(target.documentPath)!.text, [
          { start: node.contentAt, end: node.closeAt, value: String(maximum) }
        ])
      )
    );
  }
}

/**
 * @param base - Source graph.
 * @param change - Path intent.
 * @returns Target page, document and optional anchor.
 */
function resolveTarget(base: SourceBase, change: OFDReplacePathsChange) {
  if ((change.anchorKey === undefined) === (change.pagePath === undefined)) {
    throw new OFDSourceError("Path replacement requires either an anchor or a page.");
  }
  if (change.anchorKey !== undefined) {
    const anchor = base.objects.get(change.anchorKey);
    if (
      !anchor ||
      !anchor.object.transformable ||
      !anchor.element.parent ||
      !["Layer", "PageBlock"].includes(anchor.element.parent.localName)
    ) {
      throw new OFDSourceError("Invalid path replacement.");
    }
    return { anchor, pagePath: anchor.object.pagePath, documentPath: anchor.object.documentPath };
  }

  const page = base.pages.find(item => item.path === change.pagePath);

  if (!page) {
    throw new OFDSourceError("Unknown target page.");
  }
  return { anchor: undefined, pagePath: page.path, documentPath: page.documentPath };
}
