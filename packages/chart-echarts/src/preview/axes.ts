import type { ChartPreviewAxis } from "@quirekit/chart";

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
  return {
    type: axis.categories === undefined ? "value" : "category",
    ...(axis.categories === undefined ? { min: axis.min, max: axis.max } : { data: axis.categories }),
    position, inverse: axis.reversed === true, offset: 32 * Math.floor(index / 2),
    axisTick: { show: false },
    axisLine: { show: axis.visible, lineStyle: { color: "#bfc4ca" } },
    axisLabel: { show: axis.visible, color: "#555555", width: 110, overflow: "truncate", hideOverlap: true,
      ...(axis.percent ? { formatter: "{value}%" } : {}) },
    splitLine: { show: axis.gridlines, lineStyle: { color: "#e8ebee" } }
  };
}
