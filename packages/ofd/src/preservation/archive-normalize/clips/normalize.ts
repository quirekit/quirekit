import { classifyArchiveClip } from "../../archive-check/clips/geometry";
import { editSourceAttribute } from "../../xml/edits";
import { sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import { removeArchiveElement } from "../edits";
import type { ArchivePartEdits } from "../types";
import { foldTextClip } from "./text";

/**
 * Removes redundant or empty clips before the archive's final clause checks.
 * @param drawing - Native, independently painted graphic.
 * @param part - Original-coordinate edit and evidence sink.
 */
export function normalizeArchiveClips(drawing: SourceElement, part: ArchivePartEdits): void {
  const clips = sourceChildren(drawing, "Clips")[0];
  if (!clips) return;
  const change = classifyArchiveClip(drawing, clips);
  const id = drawing.attributes.get("ID")?.value;
  const label = id ? `图元 ${id}` : drawing.localName;
  if (change === "covers-boundary") {
    removeArchiveElement(part, clips, "6.3.2 a", `${label}的裁剪区包含整个外框，已去除裁剪。`);
  } else if (typeof change === "object") {
    if ("polygon" in change) return;
    if (drawing.localName === "TextObject" && foldTextClip(drawing, change, part)) {
      removeArchiveElement(part, clips, "6.3.3 a", `${label}的矩形裁剪已并入文字外框，保留原绘制位置。`);
    } else if (clips.attributes.has("TransFlag")) {
      editSourceAttribute(clips, "TransFlag", undefined, part.edits);
      part.changes.push({ path: part.path, clause: "6.3.2", message: `${label}保留实际生效的部分裁剪，去除无效的变换标记。` });
    }
  } else if (change === "empty") {
    const visible = drawing.attributes.get("Visible")?.value.trim();
    if (visible !== undefined && !["true", "false", "0", "1"].includes(visible)) return;
    editSourceAttribute(drawing, "Visible", "false", part.edits);
    removeArchiveElement(part, clips, "6.3.2 b", `${label}的裁剪区面积为零，已去除裁剪并设为不可见。`);
  }
}
