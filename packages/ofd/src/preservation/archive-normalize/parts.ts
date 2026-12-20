import { editSourceAttribute } from "../xml/edits";
import { ofdNamespace, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import { normalizeWidth, removeIdlePaint } from "./guidance/appearance";
import { normalizePageLayers } from "./layers";
import { normalizeArchiveActions } from "./actions";
import { normalizeArchiveClips } from "./clips/normalize";
import { blockArchivePart, hasForeignArchiveElements, removeArchiveElement } from "./edits";
import { normalizeArchiveText } from "./text";
import { normalizeArchiveTagNames } from "./tag-names";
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
  if (root.localName === "ColorSpace" && root.parent?.localName === "ColorSpaces" && root.attributes.get("Type")?.value === "Gray") {
    editSourceAttribute(root, "Type", "GRAY", part.edits);
    part.changes.push({ clause: "6.3.1 b", path: part.path, message: "灰度类型使用附录 A 的 GRAY 枚举。" });
  }
  if (drawings.has(root.localName)) {
    const removed = part.boundPaint?.has(root) ? [] : removeIdlePaint(root, part);
    if (root.localName === "TextObject") normalizeWidth(root, part);
    normalizeArchiveActions(root, "drawing", resolveGoto, part);
    if (root.attributes.get("BlendMode")?.value === "Normal") {
      editSourceAttribute(root, "BlendMode", undefined, part.edits);
      part.changes.push({ clause: "GB/T 33190 附录 A", path: part.path, message: "省略与标准绘制一致的普通混合模式扩展。" });
    }
    if (root.localName === "ImageObject") disableInterpolation(root, part);
    if (root.localName === "TextObject") normalizeArchiveText(root, part);
    if (root.localName === "PathObject") orderPathColors(root, part, removed);
    normalizeArchiveClips(root, part);
  }
  // Action regions and clip areas belong to their drawing. Traversing them could overlap the owning edit.
  for (const child of root.children) {
    if (child.localName !== "Actions" && child.localName !== "Clips") normalizeDrawings(child, resolveGoto, part);
  }
}

/**
 * Restore the CT_Path sequence without rewriting a pattern or shading that has its own edits.
 * @param path - One standard PathObject.
 * @param part - Lexical source and edits for its owning part.
 * @param removed - Already omitted non-painting colors.
 */
function orderPathColors(path: SourceElement, part: ArchivePartEdits, removed: readonly SourceElement[]): void {
  const order = ["StrokeColor", "FillColor", "AbbreviatedData"];
  const fields = path.children.filter(node => !removed.includes(node) && order.includes(node.localName));
  if (fields.length < 2 || fields.some(field => field.namespace !== ofdNamespace || field.children.length)
    || new Set(fields.map(field => field.localName)).size !== fields.length) return;
  const sorted = [...fields].sort((left, right) => order.indexOf(left.localName) - order.indexOf(right.localName));
  if (sorted.every((field, index) => field === fields[index])) return;
  for (const [i, slot] of fields.entries()) {
    const field = sorted[i]!;
    part.edits.push({ start: slot.outerStart, end: slot.outerEnd, value: part.source.slice(field.outerStart, field.outerEnd) });
  }
  part.changes.push({ clause: "GB/T 33190 附录 A", path: part.path, message: "按 CT_Path 的顺序写入描边色、填充色与路径，保留原值。" });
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
  normalizeArchiveTagNames(root, part);
  if (root.localName === "Document") normalizeDocument(root, resolveGoto, part);
  if (root.localName === "Page") {
    normalizePageLayers(root, part);
    normalizeArchiveActions(root, "Page", resolveGoto, part);
  }
  if (root.localName === "Page" || root.localName === "Res" || root.localName === "PageAnnot") {
    normalizeDrawings(root, resolveGoto, part);
  }
}
