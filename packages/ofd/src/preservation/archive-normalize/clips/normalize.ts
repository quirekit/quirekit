import { onlyClipAttributes } from "../../clipping/filled-path";
import { editSourceAttribute } from "../../xml/edits";
import { sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import { removeArchiveElement } from "../edits";
import type { ArchivePartEdits } from "../types";
import { classifyArchiveClip } from "./geometry";

/**
 * Removes redundant or empty clips before the archive's final clause checks.
 * @param drawing - Native, independently painted graphic.
 * @param part - Original-coordinate edit and evidence sink.
 */
export function normalizeArchiveClips(drawing: SourceElement, part: ArchivePartEdits): void {
  if (drawing.localName === "CompositeObject" || drawing.localName === "VideoObject") return;
  const containers = sourceChildren(drawing, "Clips"), clips = containers[0];
  if (containers.length !== 1 || !clips || clips.text.trim() || !onlyClipAttributes(clips, [])
    || drawing.children.some(child => child.localName === "Border")) return;
  const change = classifyArchiveClip(drawing, clips);
  const id = drawing.attributes.get("ID")?.value;
  const label = id ? `图元 ${id}` : drawing.localName;
  if (change === "covers-boundary") {
    removeArchiveElement(part, clips, "6.3.2 a", `${label}的裁剪区包含整个外框，已去除裁剪。`);
  } else if (change === "empty") {
    const visible = drawing.attributes.get("Visible")?.value.trim();
    if (visible !== undefined && !["true", "false", "0", "1"].includes(visible)) return;
    editSourceAttribute(drawing, "Visible", "false", part.edits);
    removeArchiveElement(part, clips, "6.3.2 b", `${label}的裁剪区面积为零，已去除裁剪并设为不可见。`);
  }
}
