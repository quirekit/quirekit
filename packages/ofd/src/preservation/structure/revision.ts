import { copySourceObjects } from "../page/copy-objects";
import { OFDSourceError } from "../error";
import { readSourceBase } from "../model/read";
import type { SourceBase } from "../model/types";
import type { OFDSourceChange, OFDSourceFieldChange } from "../types";
import { updateSourceBookmarks } from "./bookmarks";
import { setSourceOutlines } from "../navigation/write";
import { setSourceOwnedAnnotations } from "./annotations/write";
import { editSourceAnnotations } from "./annotations/edit";
import { insertSourceBlankText } from "./takeover/blank-text";
import { nextSourceObjectId } from "./documents";
import { identifySourceObjects } from "./takeover/identify";
import { replaceSourceFontFile } from "./font-files";
import { setSourceDocumentInfo } from "../document-info/write";
import { setSourcePageTemplate } from "../page-template/write";
import { restrictSourceEditing } from "../permissions/write";
import { preserveObjectRefs } from "./custom-data/guard";
import { removeSourceCustomData, setSourceCustomData } from "./custom-data";
import { replaceSourceTextObjects, writeSourceTextPlans } from "./objects";
import { planSourceTextRun } from "./text-runs";
import { planSourceGraphicRun } from "./graphic-runs";
import { writeSourceMaxUnitId } from "./graphic-plan";
import { insertSourceGraphic } from "./graphics";
import { setSourceObjectActions } from "./actions/write";
import { replaceSourceImage } from "./replace-image";
import { setSourceGrid } from "./grid";
import { replaceSourceRectangles } from "./rectangles";
import { replaceSourceStrokes } from "./strokes/write";
import { replaceSourcePaths } from "./paths/write";
import { embedSourceFont } from "./fonts";
import { setSourceDocumentMedia } from "../media/write";
import { setSourcePageArea } from "../page/write";
import { insertSourcePage } from "../page/insert";
import { removeSourcePage } from "../page/remove";
import { moveSourceObjects } from "../page/move";
import { planSourceMoveRun } from "../page/move-runs";
import type { OFDMoveObjectsChange } from "../page/types";
import { applySourceEdits } from "../xml/edits";
import type { SourceEdit } from "../xml/types";
import { removeSourceObjects } from "../page/delete";
import { restackSourceObjects } from "../page/restack";
import type { OFDReplaceTextObjectsChange, OFDStructureChange } from "./types";

/**
 * Narrows format operations that change archive or drawing structure.
 * @param change - Public format operation.
 * @returns Whether this operation needs a private archive transaction.
 */
export function isSourceStructureChange(change: OFDSourceChange): change is OFDStructureChange {
  return (
    change.type === "set-object-actions" ||
    change.type === "replace-strokes" ||
    change.type === "replace-paths" ||
    change.type === "replace-rectangles" ||
    change.type === "replace-text-objects" ||
    change.type === "add-object-tags" ||
    change.type === "set-custom-data" ||
    change.type === "remove-custom-data" ||
    change.type === "insert-image" ||
    change.type === "replace-image" ||
    change.type === "insert-grid" ||
    change.type === "set-grid" ||
    change.type === "embed-font" ||
    change.type === "set-page-area" ||
    change.type === "update-bookmarks" ||
    change.type === "set-outlines" ||
    change.type === "set-owned-annotations" ||
    change.type === "edit-annotations" ||
    change.type === "identify-objects" ||
    change.type === "insert-blank-text" ||
    change.type === "replace-font-file" ||
    change.type === "set-document-info" ||
    change.type === "set-page-template" ||
    change.type === "set-document-media" ||
    change.type === "restrict-editing" ||
    change.type === "insert-page" ||
    change.type === "remove-page" ||
    change.type === "move-objects" ||
    change.type === "remove-objects" ||
    change.type === "copy-objects" ||
    change.type === "restack-objects"
  );
}

/**
 * Separates field operations while rejecting ambiguous cross-domain assignments.
 * @param changes - Complete atomic source intent.
 * @returns Existing-object field operations.
 */
export function sourceFieldChanges(changes: readonly OFDSourceChange[]): OFDSourceFieldChange[] {
  const replaced = new Set<string>();
  const metadata = new Set<string>();
  const pages = new Set<string>();
  const images = new Set<string>();
  const grids = new Set<string>();
  const moved = new Set<string>();

  for (const change of changes) {
    if (change.type === "move-objects") {
      for (const key of change.keys) {
        if (moved.has(key)) {
          throw new OFDSourceError("Duplicate object move.");
        }
        moved.add(key);
      }
    }
    if (change.type === "remove-objects") {
      for (const key of change.keys) {
        if (replaced.has(key)) {
          throw new OFDSourceError("Duplicate structural source target.");
        }
        replaced.add(key);
      }
    }
    if (change.type === "set-grid") {
      if (grids.has(change.key)) {
        throw new OFDSourceError("Duplicate grid replacement.");
      }
      grids.add(change.key);
    }
    if (change.type === "set-object-actions") {
      const key = `actions:${change.key}`;
      if (metadata.has(key)) {
        throw new OFDSourceError("Duplicate object action assignment.");
      }
      metadata.add(key);
    }
    if (change.type === "replace-image") {
      if (images.has(change.key)) {
        throw new OFDSourceError("Duplicate image replacement.");
      }
      images.add(change.key);
    }
    if (change.type === "set-page-area") {
      if (pages.has(change.pagePath)) {
        throw new OFDSourceError("Duplicate page geometry assignment.");
      }
      pages.add(change.pagePath);
    }
    if (
      change.type === "replace-text-objects" ||
      change.type === "replace-rectangles" ||
      change.type === "replace-strokes" ||
      change.type === "replace-paths"
    ) {
      for (const key of [
        ...change.keys,
        ...(change.type === "replace-text-objects" ? (change.decorationKeys ?? []) : [])
      ]) {
        if (replaced.has(key)) {
          throw new OFDSourceError("Duplicate structural source target.");
        }
        replaced.add(key);
      }
    }
    if (change.type === "set-page-template") {
      const key = JSON.stringify([change.documentPath, "page-template", change.name]);
      if (metadata.has(key)) {
        throw new OFDSourceError("Duplicate page-template assignment.");
      }
      metadata.add(key);
    }
    if (change.type === "set-document-media") {
      const key = JSON.stringify([change.documentPath, "document-media", change.id]);
      if (metadata.has(key)) {
        throw new OFDSourceError("Duplicate document-media assignment.");
      }
      metadata.add(key);
    }
    if (change.type === "set-outlines") {
      const key = JSON.stringify([change.documentPath, "outlines"]);
      if (metadata.has(key)) {
        throw new OFDSourceError("Duplicate outline assignment.");
      }
      metadata.add(key);
    }
    if (change.type === "set-document-info") {
      const key = JSON.stringify([change.documentPath, "document-info"]);
      if (metadata.has(key)) {
        throw new OFDSourceError("Duplicate document-information assignment.");
      }
      metadata.add(key);
    }
    if (change.type === "set-custom-data" || change.type === "add-object-tags") {
      const key = JSON.stringify([change.documentPath, change.namespace]);
      if (metadata.has(key)) {
        throw new OFDSourceError("Duplicate custom-data assignment.");
      }
      metadata.add(key);
    }
  }

  const fields = changes.filter(
    (change): change is OFDSourceFieldChange => !isSourceStructureChange(change)
  );
  // Field changes apply before structure, so a moved drawing may also be repositioned in the same transaction.
  if ([...moved].some(key => replaced.has(key))) {
    throw new OFDSourceError("Moved objects overlap a structural replacement.");
  }
  if (
    fields.some(change => replaced.has(change.key) || grids.has(change.key)) ||
    [...grids].some(key => replaced.has(key))
  ) {
    throw new OFDSourceError("Structural replacement overlaps a field assignment.");
  }
  return fields;
}

/**
 * Prepares structure against private entries and validates each complete graph.
 * @param base - Current field-projected source graph.
 * @param changes - Ordered structural operations.
 * @param runs - Prepare consecutive text replacements, moves and grid or drawing operations together; false applies every operation on its own, for comparison.
 * @returns Fully validated source graph and changed drawing identities.
 */
export function applySourceStructure(
  base: SourceBase,
  changes: readonly OFDStructureChange[],
  runs = true
) {
  const entries = new Map(base.entries);
  const objects = new Set<string>();
  const anchors = [base];

  for (let index = 0; index < changes.length; index++) {
    const change = changes[index]!;
    // Consecutive independent text replacements are prepared on one graph and read once; see `planSourceTextRun`.
    const run = runs ? planSourceTextRun(base, changes, index) : undefined;

    if (run) {
      for (const item of changes.slice(index, run.end)) {
        noteSourceTextObjects(base, item as OFDReplaceTextObjectsChange, objects);
      }

      writeSourceTextPlans(base, run.plans, entries);
      base = readSourceBase(base.original, entries, base);
      index = run.end - 1;
      continue;
    }
    // Consecutive grid and drawing operations are likewise written together and read once; see `planSourceGraphicRun`.
    const drawings = runs ? planSourceGraphicRun(base, changes, index) : undefined;

    if (drawings) {
      for (const item of changes.slice(index, drawings.end)) {
        noteSourceGraphic(base, item, objects);
      }

      const pages = new Map<string, SourceEdit[]>();

      for (const plan of drawings.plans) {
        pages.set(plan.pagePath, [...(pages.get(plan.pagePath) ?? []), ...plan.edits]);
      }
      for (const [path, edits] of pages) {
        entries.set(
          path,
          new TextEncoder().encode(applySourceEdits(base.xml.get(path)!.text, edits))
        );
      }

      const maximum = Math.max(...drawings.plans.map(plan => plan.maximum ?? -Infinity));

      if (Number.isFinite(maximum)) {
        writeSourceMaxUnitId(base, drawings.plans[0]!.documentPath, maximum, entries);
      }

      base = readSourceBase(base.original, entries, base);
      index = drawings.end - 1;
      continue;
    }
    // Consecutive moves are likewise written together and read once; see `planSourceMoveRun`.
    const moves = runs ? planSourceMoveRun(base, changes, index) : undefined;

    if (moves) {
      for (const item of changes.slice(index, moves.end)) {
        noteSourceMove(base, item as OFDMoveObjectsChange, objects);
      }
      for (const [path, edits] of moves.edits) {
        entries.set(
          path,
          new TextEncoder().encode(applySourceEdits(base.xml.get(path)!.text, edits))
        );
      }

      base = readSourceBase(base.original, entries, base);
      index = moves.end - 1;
      continue;
    }
    if (
      change.type === "set-object-actions" ||
      change.type === "replace-image" ||
      change.type === "set-grid"
    ) {
      objects.add(change.key);
    } else if (change.type === "move-objects") {
      noteSourceMove(base, change, objects);
    } else if (change.type === "remove-objects" || change.type === "restack-objects") {
      change.keys.forEach(key => objects.add(key));
    } else if (change.type === "update-bookmarks") {
      change.links?.forEach(link => objects.add(link.key));
    } else if (change.type === "copy-objects") {
      const page = base.pages.find(item => item.path === change.targetPagePath);
      if (!page) {
        throw new OFDSourceError("Unknown target page.");
      }
      change.ids.forEach(id => objects.add(JSON.stringify([page.documentPath, page.path, id])));
    } else if (change.type === "replace-paths" && change.anchorKey === undefined) {
      const page = base.pages.find(item => item.path === change.pagePath);
      if (!page) {
        throw new OFDSourceError("Unknown target page.");
      }

      change.keys.forEach(key => objects.add(key));
      change.paths.forEach(object =>
        objects.add(JSON.stringify([page.documentPath, page.path, object.id]))
      );
    } else if (change.type === "insert-image" && change.pagePath !== undefined) {
      const page = base.pages.find(item => item.path === change.pagePath);
      if (!page) {
        throw new OFDSourceError("Unknown target page.");
      }
      objects.add(JSON.stringify([page.documentPath, page.path, change.id]));
    } else if (change.type === "insert-blank-text") {
      // The new text object takes the Document's next ID.
      const page = base.pages.find(item => item.path === change.pagePath);
      if (!page) {
        throw new OFDSourceError("Unknown target page.");
      }
      objects.add(
        JSON.stringify([
          page.documentPath,
          page.path,
          String(nextSourceObjectId(base, page.documentPath))
        ])
      );
    } else if (
      change.type !== "add-object-tags" &&
      change.type !== "set-custom-data" &&
      change.type !== "remove-custom-data" &&
      change.type !== "embed-font" &&
      change.type !== "set-page-area" &&
      change.type !== "set-owned-annotations" &&
      change.type !== "edit-annotations" &&
      change.type !== "set-outlines" &&
      change.type !== "identify-objects" &&
      change.type !== "replace-font-file" &&
      change.type !== "set-document-info" &&
      change.type !== "set-page-template" &&
      change.type !== "set-document-media" &&
      change.type !== "restrict-editing" &&
      change.type !== "insert-page" &&
      change.type !== "remove-page"
    ) {
      const anchor = base.objects.get(change.anchorKey!)?.object;
      if (!anchor) {
        throw new OFDSourceError("Unknown structural insertion anchor.");
      }
      if (change.type === "replace-strokes" || change.type === "replace-paths") {
        change.keys.forEach(key => objects.add(key));
        change.paths.forEach(object =>
          objects.add(JSON.stringify([anchor.documentPath, anchor.pagePath, object.id]))
        );
      } else if (change.type === "replace-rectangles") {
        change.keys.forEach(key => objects.add(key));
        change.rectangles.forEach(object =>
          objects.add(JSON.stringify([anchor.documentPath, anchor.pagePath, object.id]))
        );
      } else if (change.type === "replace-text-objects") {
        noteSourceTextObjects(base, change, objects);
      } else {
        objects.add(JSON.stringify([anchor.documentPath, anchor.pagePath, change.id]));
      }
    }
    if (change.type === "replace-strokes") {
      replaceSourceStrokes(base, change, entries);
    } else if (change.type === "replace-paths") {
      replaceSourcePaths(base, change, entries);
    } else if (change.type === "replace-rectangles") {
      replaceSourceRectangles(base, change, entries);
    } else if (change.type === "set-grid") {
      setSourceGrid(base, change, entries);
    } else if (change.type === "set-page-area") {
      setSourcePageArea(base, change, entries);
    } else if (change.type === "insert-page") {
      insertSourcePage(base, change, entries);
    } else if (change.type === "remove-page") {
      removeSourcePage(base, change, entries);
    } else if (change.type === "move-objects") {
      moveSourceObjects(base, change, entries);
    } else if (change.type === "remove-objects") {
      removeSourceObjects(base, change, entries);
    } else if (change.type === "restack-objects") {
      restackSourceObjects(base, change, entries);
    } else if (change.type === "copy-objects") {
      copySourceObjects(base, change, entries);
    } else if (change.type === "set-object-actions") {
      setSourceObjectActions(base, change, entries);
    } else if (change.type === "replace-image") {
      replaceSourceImage(base, change, entries);
    } else if (change.type === "embed-font") {
      embedSourceFont(base, change, entries);
    } else if (change.type === "set-custom-data" || change.type === "add-object-tags") {
      setSourceCustomData(base, change, entries);
    } else if (change.type === "remove-custom-data") {
      removeSourceCustomData(base, change, entries);
    } else if (change.type === "update-bookmarks") {
      updateSourceBookmarks(base, change, entries);
    } else if (change.type === "set-outlines") {
      setSourceOutlines(base, change, entries);
    } else if (change.type === "set-owned-annotations") {
      setSourceOwnedAnnotations(base, change, entries);
    } else if (change.type === "edit-annotations") {
      editSourceAnnotations(base, change, entries);
    } else if (change.type === "identify-objects") {
      identifySourceObjects(base, change, entries);
    } else if (change.type === "insert-blank-text") {
      insertSourceBlankText(base, change, entries);
    } else if (change.type === "replace-font-file") {
      replaceSourceFontFile(base, change, entries);
    } else if (change.type === "set-document-info") {
      setSourceDocumentInfo(base, change, entries);
    } else if (change.type === "set-page-template") {
      setSourcePageTemplate(base, change, entries);
    } else if (change.type === "set-document-media") {
      setSourceDocumentMedia(base, change, entries);
    } else if (change.type === "restrict-editing") {
      restrictSourceEditing(base, change, entries);
    } else if (change.type === "replace-text-objects") {
      replaceSourceTextObjects(base, change, entries);
    } else {
      insertSourceGraphic(base, change, entries);
    }
    // Custom data lives in its own entries; unless the Document gained its CustomTags reference, pages and objects are
    // unchanged and the graph only needs the new entries.
    if (
      change.type === "set-custom-data" &&
      entries.get(change.documentPath) === base.entries.get(change.documentPath)
    ) {
      base = { ...base, entries: new Map(entries) };
      continue;
    }
    // Source references and global drawing IDs are checked before any result is published.
    base = readSourceBase(base.original, entries, base);
    if (change.type === "add-object-tags") anchors.push(base);
  }
  // Runs and individual edits must prove the same final ownership before publishing a revision.
  if (changes.some(change => change.type.startsWith("replace-") || change.type === "remove-objects"
    || change.type === "move-objects" || change.type === "remove-page" || change.type === "set-grid")) {
    for (const anchor of anchors) preserveObjectRefs(anchor, base);
  }
  return { base, objects: Object.freeze([...objects]) };
}

/**
 * Records the drawings a grid or drawing operation changes, as applying it on its own records them.
 * @param base - Graph before the run, holding its anchor.
 * @param change - Operation.
 * @param objects - Changed drawing identities.
 */
function noteSourceGraphic(
  base: SourceBase,
  change: OFDStructureChange,
  objects: Set<string>
): void {
  if (change.type === "set-grid") {
    objects.add(change.key);
    return;
  }
  if (
    change.type !== "insert-grid" &&
    change.type !== "insert-image" &&
    change.type !== "replace-strokes" &&
    change.type !== "replace-rectangles"
  ) {
    return;
  }

  const anchor = base.objects.get(change.anchorKey!)!.object;
  const key = (id: string) => JSON.stringify([anchor.documentPath, anchor.pagePath, id]);

  if (change.type === "insert-grid" || change.type === "insert-image") {
    objects.add(key(change.id));
    return;
  }

  change.keys.forEach(item => objects.add(item));
  (change.type === "replace-strokes" ? change.paths : change.rectangles).forEach(object =>
    objects.add(key(object.id))
  );
}

/**
 * Records the drawings a move changes: each one under its old and its new key.
 * @param base - Graph holding them.
 * @param change - Move.
 * @param objects - Changed drawing identities.
 */
function noteSourceMove(
  base: SourceBase,
  change: OFDMoveObjectsChange,
  objects: Set<string>
): void {
  for (const key of change.keys) {
    const object = base.objects.get(key)?.object;
    objects.add(key);
    if (object) {
      objects.add(JSON.stringify([object.documentPath, change.targetPagePath, object.id]));
    }
  }
}

/**
 * Records the drawings a text group replacement changes: the replaced and auxiliary ones and every new one.
 * @param base - Graph holding its anchor.
 * @param change - Replacement.
 * @param objects - Changed drawing identities.
 */
function noteSourceTextObjects(
  base: SourceBase,
  change: OFDReplaceTextObjectsChange,
  objects: Set<string>
): void {
  const anchor = base.objects.get(change.anchorKey)!.object;
  const key = (id: string) => JSON.stringify([anchor.documentPath, anchor.pagePath, id]);
  change.keys.forEach(item => objects.add(item));
  change.decorationKeys?.forEach(item => objects.add(item));

  for (const object of [
    ...(change.decorations ?? []),
    ...(change.strokes ?? []),
    ...change.objects
  ]) {
    objects.add(key(object.id));
  }
}

/**
 * Compares shared archive entries, inspecting bytes only for replaced payloads.
 * @param left - Initial archive entries.
 * @param right - Current archive entries.
 * @returns Exactly changed entry paths.
 */
export function changedStructurePaths(
  left: ReadonlyMap<string, Uint8Array>,
  right: ReadonlyMap<string, Uint8Array>
): readonly string[] {
  return [...new Set([...left.keys(), ...right.keys()])].filter(path => {
    const original = left.get(path);
    const bytes = right.get(path);
    return (
      original !== bytes &&
      (!original ||
        !bytes ||
        original.length !== bytes.length ||
        original.some((value, index) => value !== bytes[index]))
    );
  });
}
