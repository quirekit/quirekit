import type { WorkbookChartValueAxis, WorkbookChartValueScale } from "@quirekit/workbook";
import { chartValue as c } from "./text";

const axisIds = { primary: { category: 100, value: 200 }, secondary: { category: 300, value: 400 } } as const;
const orientation = c("orientation", "minMax");
const ticks = c("majorTickMark", "none") + c("minorTickMark", "none") + c("tickLblPos", "nextTo");

/** @param axis - Value scale used by the plot. @returns Native references to its category and value axes. */
export function chartAxisReferences(axis: WorkbookChartValueAxis): string {
  const { category, value } = axisIds[axis];
  return c("axId", category) + c("axId", value);
}

/** @param id - Native axis identity. @param crossId - Reference to the perpendicular axis.
 * @param position - Edge of this scale. @param scale - Authored bounds and labels.
 * @param pairedCategory - Whether the perpendicular axis has categories. @returns A native numeric axis. */
function writeValueAxis(id: number, crossId: number, position: "b" | "l" | "r",
  scale: WorkbookChartValueScale | undefined, pairedCategory: boolean): string {
  const bounds = (scale?.max === undefined ? "" : c("max", scale.max)) + (scale?.min === undefined ? "" : c("min", scale.min));
  const gridlines = position === "l" || (position === "b" && pairedCategory) ? "<c:majorGridlines/>" : "";
  return `<c:valAx>${c("axId", id)}<c:scaling>${orientation}${bounds}</c:scaling>${c("delete", false)}${c("axPos", position)}${gridlines}<c:numFmt formatCode="${scale?.format ?? "General"}" sourceLinked="0"/>${ticks}${c("crossAx", crossId)}${c("crosses", position === "r" ? "max" : "autoZero")}${pairedCategory ? c("crossBetween", "between") : ""}</c:valAx>`;
}

/** @param axis - Value scale being written. @param horizontal - Whether the category axis runs vertically.
 * @param scale - Authored bounds and numeric tick format. @returns Linked category and value axis declarations. */
export function writeChartAxes(axis: WorkbookChartValueAxis, horizontal: boolean, scale?: WorkbookChartValueScale): string {
  const ids = axisIds[axis];
  const secondary = axis === "secondary";
  const category = `<c:catAx>${c("axId", ids.category)}<c:scaling>${orientation}</c:scaling>${c("delete", secondary)}${c("axPos", horizontal ? "l" : "b")}${ticks}${c("crossAx", ids.value)}${c("crosses", "autoZero")}${c("auto", true)}${c("lblAlgn", "ctr")}${c("lblOffset", 100)}</c:catAx>`;
  return category + writeValueAxis(ids.value, ids.category, horizontal ? "b" : secondary ? "r" : "l", scale, true);
}

/** @param horizontal - Scale in the X direction. @param vertical - Scale in the Y direction. @returns Two numeric axes linked to one another. */
export function writeScatterAxes(horizontal?: WorkbookChartValueScale, vertical?: WorkbookChartValueScale): string {
  const { category: x, value: y } = axisIds.primary;
  return writeValueAxis(x, y, "b", horizontal, false) + writeValueAxis(y, x, "l", vertical, false);
}
