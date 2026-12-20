import { comparisonScale } from "../../archive-check/clips/geometry";
import { clipNumber, clipNumbers, clipUnit } from "../../archive-check/clips/numbers";
import type { ArchiveClipEdges } from "../../archive-check/clips/types";
import { OFDSourceError } from "../../error";
import { editSourceAttribute } from "../../xml/edits";
import { sourceChildren } from "../../xml/parse";
import type { SourceEdit, SourceElement } from "../../xml/types";
import type { ArchivePartEdits } from "../types";

/**
 * Expresses the intersection of a rectangular clip and an untransformed text frame as one Boundary.
 * @param drawing - Text drawing in its page or enclosing block's local coordinates.
 * @param region - Positive partial intersection relative to the old Boundary.
 * @param part - Sink for atomic original-coordinate XML changes.
 * @returns Whether the clip may be dropped without moving a glyph or changing a cut edge.
 */
export function foldTextClip(drawing: SourceElement, region: ArchiveClipEdges, part: ArchivePartEdits): boolean {
  const edits: SourceEdit[] = [];
  try {
    const matrix = drawing.attributes.get("CTM");
    if (matrix && clipNumbers(matrix.value, 6).some((value, index) => value !== (index === 0 || index === 3 ? clipUnit : 0n))) return false;
    if (Object.values(region).some(edge => edge % comparisonScale !== 0n)) return false;
    const [x, y] = clipNumbers(drawing.attributes.get("Boundary")?.value, 4);
    const dx = region.left / comparisonScale, dy = region.top / comparisonScale;
    const box = [x! + dx, y! + dy, region.right / comparisonScale - dx, region.bottom / comparisonScale - dy];
    editSourceAttribute(drawing, "Boundary", box.map(decimal).join(" "), edits);

    // Missing later coordinates inherit their previous value. Translate each explicit coordinate
    // once and keep the inheritance chain intact. Decline ambiguous first origins.
    const codes = sourceChildren(drawing, "TextCode");
    if (!codes[0]?.attributes.has("X") || !codes[0].attributes.has("Y")) return false;
    for (const code of codes) {
      for (const [axis, offset] of [["X", dx], ["Y", dy]] as const) {
        const coordinate = code.attributes.get(axis);
        if (offset && coordinate) editSourceAttribute(code, axis, decimal(clipNumber(coordinate.value.trim()) - offset), edits);
      }
    }
  } catch (error) {
    if (!(error instanceof OFDSourceError)) throw error;
    return false;
  }
  part.edits.push(...edits);
  return true;
}

/** @param value - Integer millionths of a millimetre. @returns Exact signed decimal without exponent notation. */
function decimal(value: bigint): string {
  const magnitude = value < 0n ? -value : value;
  const fraction = String(magnitude % clipUnit).padStart(6, "0").replace(/0+$/u, "");
  return (value < 0n ? "-" : "") + String(magnitude / clipUnit) + (fraction ? "." + fraction : "");
}
