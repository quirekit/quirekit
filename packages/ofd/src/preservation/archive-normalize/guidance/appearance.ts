import { horizontalFactor, idlePaint } from "../../archive-check/guidance/paint";
import { editSourceAttribute } from "../../xml/edits";
import { sourceChildren } from "../../xml/parse";
import type { SourceEdit, SourceElement } from "../../xml/types";
import type { ArchivePartEdits } from "../types";

/** @param node - One drawing. @param part - Original offsets in its own XML.
 * @returns Removed leaf colors, excluded from subsequent schema reordering.
 */
export function removeIdlePaint(node: SourceElement, part: ArchivePartEdits): readonly SourceElement[] {
  const idle = idlePaint(node);
  const fields = idle.children.filter(child => !child.children.length && !child.text.trim());
  if (fields.length || idle.attributes.length) {
    for (const name of idle.attributes) editSourceAttribute(node, name, undefined, part.edits);
    for (const child of fields) part.edits.push({ start: child.outerStart, end: child.outerEnd, value: "" });
    part.changes.push({ path: part.path, clause: "6.3.3 c–e", message: "省略 " + node.localName + " 不参与绘制的修饰属性。" });
  }
  return fields;
}

/**
 * Scale the local origins and explicit advances together with the glyph outlines.
 * A clip, stroke or rotated glyph would require more than a change of character width.
 * @param node - TextObject with explicit coordinates.
 * @param part - Original XML offsets.
 */
export function normalizeWidth(node: SourceElement, part: ArchivePartEdits): void {
  const scale = horizontalFactor(node);
  if (!scale || ["ReadDirection", "CharDirection"].some(name => Number(node.attributes.get(name)?.value ?? "0") !== 0)
    || !["false", "0"].includes(node.attributes.get("Stroke")?.value ?? "false") || sourceChildren(node, "Clips").length) return;
  const width = scale * Number(node.attributes.get("HScale")?.value ?? "1");
  if (!Number.isFinite(width) || width <= 0) return;
  const codes = sourceChildren(node, "TextCode");
  if (!codes.length) return;
  const edits: SourceEdit[] = [];
  for (const code of codes) {
    const x = Number(code.attributes.get("X")?.value) * scale;
    const advances = code.attributes.get("DeltaX")?.value.trim().split(/\s+/u).map(value => scale * Number(value));
    if (!Number.isFinite(x) || advances?.some(value => !Number.isFinite(value))
      || (!advances && Array.from(code.text).length > 1)) return;
    editSourceAttribute(code, "X", String(x), edits);
    if (advances) editSourceAttribute(code, "DeltaX", advances.join(" "), edits);
  }
  editSourceAttribute(node, "CTM", undefined, edits);
  editSourceAttribute(node, "HScale", String(width), edits);
  part.edits.push(...edits);
  part.changes.push({ clause: "6.6 d", path: part.path, message: "按字形原点和横向步长等效转换到 HScale。" });
}
