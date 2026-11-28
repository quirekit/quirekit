import { editSourceAttribute } from "../xml/edits";
import { ofdNamespace, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import { normalizeArchiveActions } from "./actions";
import { normalizeArchiveClips } from "./clips/normalize";
import { blockArchivePart, hasForeignArchiveElements, removeArchiveElement } from "./edits";
import type { ArchiveGotoResolver } from "./targets";
import type { ArchivePartEdits } from "./types";

const drawings = new Set(["TextObject", "PathObject", "ImageObject", "CompositeObject", "VideoObject"]);

/**
 * Removes document-only settings and normalizes document and outline actions.
 * @param root - Document root.
 * @param resolveGoto - Document-local target lookup.
 * @param part - Accumulated part edits and evidence.
 */
function normalizeDocument(root: SourceElement, resolveGoto: ArchiveGotoResolver, part: ArchivePartEdits): void {
  for (const [name, clause] of [["Permissions", "6.2.2 a"], ["VPreferences", "6.2.2 b"]] as const) {
    for (const element of sourceChildren(root, name)) {
      if (hasForeignArchiveElements(element)) {
        blockArchivePart(part, clause, `${name} 含私有元素，须确认其影响。`);
      } else {
        removeArchiveElement(part, element, clause, `去除 ${name} 声明。`);
      }
    }
  }
  if (sourceChildren(root, "Extensions").length) {
    blockArchivePart(part, "6.2.2 e、6.12", "须确认扩展信息的显示影响并进行固化。");
  }
  normalizeArchiveActions(root, "Document", resolveGoto, part);
  for (const outlines of sourceChildren(root, "Outlines")) visitOutlines(outlines);

  /** @param group - Outlines root or a nested OutlineElem. */
  function visitOutlines(group: SourceElement): void {
    for (const outline of sourceChildren(group, "OutlineElem")) {
      normalizeArchiveActions(outline, "OutlineElem", resolveGoto, part);
      visitOutlines(outline);
    }
  }
}

/**
 * Normalizes standard drawings inside pages, templates, shared resources and annotation appearances.
 * @param root - Standard part with drawable content.
 * @param resolveGoto - Document-local target lookup.
 * @param part - Accumulated part edits and evidence.
 */
function normalizeDrawings(root: SourceElement, resolveGoto: ArchiveGotoResolver, part: ArchivePartEdits): void {
  if (root.namespace !== ofdNamespace) return;
  if (drawings.has(root.localName)) {
    normalizeArchiveActions(root, "drawing", resolveGoto, part);
    if (root.localName === "ImageObject") disableInterpolation(root, part);
    normalizeArchiveClips(root, part);
  }
  // Action regions and clip areas belong to their drawing. Traversing them could overlap the owning edit.
  for (const child of root.children) {
    if (child.localName !== "Actions" && child.localName !== "Clips") normalizeDrawings(child, resolveGoto, part);
  }
}

/**
 * Disables interpolation only when a raster drawing already has an explicitly valid value.
 * @param image - Standard ImageObject.
 * @param part - Accumulated part edits and evidence.
 */
function disableInterpolation(image: SourceElement, part: ArchivePartEdits): void {
  const value = image.attributes.get("Interpolate")?.value;
  if (value === undefined || value === "false") return;
  if (!["false", "true", "0", "1"].includes(value.trim())) {
    blockArchivePart(part, "6.5 b", "ImageObject 的 Interpolate 属性值无效。");
    return;
  }
  editSourceAttribute(image, "Interpolate", "false", part.edits);
  part.changes.push({ clause: "6.5 b", path: part.path, message: "将显式的 ImageObject Interpolate 设为 false。" });
}

/**
 * Plans supported, non-overlapping structural edits for a reachable part.
 * @param root - Standard lexical root.
 * @param resolveGoto - Document-local target lookup.
 * @param part - Accumulated part edits and evidence.
 */
export function normalizeArchivePart(root: SourceElement, resolveGoto: ArchiveGotoResolver, part: ArchivePartEdits): void {
  if (root.localName === "Document") normalizeDocument(root, resolveGoto, part);
  if (root.localName === "Page") normalizeArchiveActions(root, "Page", resolveGoto, part);
  if (root.localName === "Page" || root.localName === "Res" || root.localName === "PageAnnot") {
    normalizeDrawings(root, resolveGoto, part);
  }
}
