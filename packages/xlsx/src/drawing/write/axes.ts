import type { WorkbookChartValueAxis, WorkbookChartValueScale } from "@quirekit/workbook";
import { chartValue as c } from "./text";

const axisIds = { primary: { category: 100, value: 200 }, secondary: { category: 300, value: 400 } } as const;

/** @param axis - Value scale used by the plot. @returns Native references to its category and value axes. */
export function chartAxisReferences(axis: WorkbookChartValueAxis): string {
  const { category, value } = axisIds[axis];
  return c("axId", category) + c("axId", value);
}

/** @param axis - Value scale being written. @param horizontal - Whether the category axis runs vertically.
 * @param scale - Authored bounds and numeric tick format. @returns Linked category and value axis declarations. */
export function writeChartAxes(axis: WorkbookChartValueAxis, horizontal: boolean, scale?: WorkbookChartValueScale): string {
  const ids = axisIds[axis];
  const secondary = axis === "secondary";
  const orientation = c("orientation", "minMax");
  const bounds = (scale?.max === undefined ? "" : c("max", scale.max)) + (scale?.min === undefined ? "" : c("min", scale.min));
  const ticks = c("majorTickMark", "none") + c("minorTickMark", "none") + c("tickLblPos", "nextTo");
  const category = `<c:catAx>${c("axId", ids.category)}<c:scaling>${orientation}</c:scaling>${c("delete", secondary)}${c("axPos", horizontal ? "l" : "b")}${ticks}${c("crossAx", ids.value)}${c("crosses", "autoZero")}${c("auto", true)}${c("lblAlgn", "ctr")}${c("lblOffset", 100)}</c:catAx>`;
  const value = `<c:valAx>${c("axId", ids.value)}<c:scaling>${orientation}${bounds}</c:scaling>${c("delete", false)}${c("axPos", horizontal ? "b" : secondary ? "r" : "l")}${secondary ? "" : "<c:majorGridlines/>"}<c:numFmt formatCode="${scale?.format ?? "General"}" sourceLinked="0"/>${ticks}${c("crossAx", ids.category)}${c("crosses", secondary ? "max" : "autoZero")}${c("crossBetween", "between")}</c:valAx>`;
  return category + value;
}
