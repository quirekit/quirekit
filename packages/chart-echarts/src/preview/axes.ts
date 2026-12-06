import type { ChartPreviewAxis } from "@quirekit/chart";

/** @param axis - The data scale and its authored display units. @returns Tick formatter for the renderer. */
function tickFormatter(axis: ChartPreviewAxis): string | ((value: number) => string) | undefined {
  const format = axis.numberFormat;
  if (!format || (axis.percent && !format.percent)) return axis.percent ? "{value}%" : undefined;
  const digits = Math.max(0, Math.min(8, Math.trunc(format.decimals || 0)));
  const number = new Intl.NumberFormat("en-US", {
    style: format.percent ? "percent" : "decimal", useGrouping: format.useGrouping,
    minimumFractionDigits: digits, maximumFractionDigits: digits
  });
  return value => number.format(axis.percent ? value / 100 : value);
}

/**
 * Formats a typed scale in the given orientation.
 * @param axis - Presentation projected from the source chart.
 * @param horizontal - Whether the axis is horizontal.
 * @param index - Position in this orientation's axis list.
 * @returns Static axis option.
 */
export function compilePreviewAxis(axis: ChartPreviewAxis, horizontal: boolean, index: number) {
  const positions = horizontal ? ["bottom", "top"] : ["left", "right"];
  const position = axis.position && positions.includes(axis.position) ? axis.position : positions[index % 2];
  const formatter = tickFormatter(axis);
  return {
    type: axis.categories === undefined ? "value" : "category",
    ...(axis.categories === undefined ? { min: axis.min, max: axis.max, ...(axis.interval !== undefined && { interval: axis.interval }) } : { data: axis.categories }),
    position, inverse: axis.reversed === true, offset: 32 * Math.floor(index / 2),
    axisTick: { show: false },
    axisLine: { show: axis.visible, ...(axis.atEdge && { onZero: false }), lineStyle: { color: "#bfc4ca" } },
    axisLabel: { show: axis.visible, color: "#555555", width: 110, overflow: "truncate", hideOverlap: true,
      ...(formatter !== undefined && { formatter }) },
    splitLine: { show: axis.gridlines, lineStyle: { color: "#e8ebee" } },
    ...(axis.title && axis.visible && { name: axis.title, nameLocation: "middle", nameGap: horizontal ? 26 : 34,
      ...(!horizontal && { nameRotate: 90 }), nameTextStyle: { color: "#555555" } })
  };
}
