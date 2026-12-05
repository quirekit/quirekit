import { copyWorkbookChartValueScale } from "./combination";
import type { WorkbookChartScatterStyle, WorkbookChartValueAxes } from "./types";

/** Supported native styles shared by commands, the editor and the file writer. */
export const workbookChartScatterStyles = ["marker", "line", "lineMarker", "smooth", "smoothMarker"] as const;

/** @param style - Native scatter style. @returns How its points and connections are displayed. */
export function workbookScatterAppearance(style: WorkbookChartScatterStyle = "marker") {
  const line = style === "marker" ? "none" as const : style.startsWith("smooth") ? "smooth" as const : "straight" as const;
  return { line, markers: style === "marker" || style.endsWith("Marker") };
}

/** @param axes - Explicit XY axis bounds and label formats. @returns Detached scales along the two numeric directions. */
export function copyScatterValueAxes(axes: WorkbookChartValueAxes | undefined): WorkbookChartValueAxes | undefined {
  const horizontal = copyWorkbookChartValueScale(axes?.horizontal);
  const primary = copyWorkbookChartValueScale(axes?.primary);
  return horizontal || primary ? Object.freeze({ ...(horizontal && { horizontal }), ...(primary && { primary }) }) : undefined;
}
