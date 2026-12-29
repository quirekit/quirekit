import { relationMarkerPath } from "@quirekit/flowchart-x6";
import type { FlowchartArrow } from "@quirekit/flowchart";
/** @param value - Marker facing left. @returns Original geometry shared with the canvas for relation endpoints. */
export function flowMarkerPath(value: FlowchartArrow): string {
  return relationMarkerPath(value) ?? ({ none: "", block: "M0 0 L8 -4 V4 Z", open: "M8 -4 L0 0 L8 4", diamond: "M0 0 L5 -4 L10 0 L5 4 Z", circle: "M0 0 a3.5 3.5 0 1 0 7 0 a3.5 3.5 0 1 0 -7 0" } as Record<string, string>)[value] ?? "";
}
