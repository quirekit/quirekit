import { WorkbookError } from "../../model/error";
import { copyWorkbookLocalPredicate } from "../../formula/predicate";
import type { WorkbookAddress, WorkbookCellResult } from "../../model/types";
import { workbookConditionalDistribution, workbookConditionalProportion, workbookConditionalThreshold } from "./numeric";
import type { WorkbookConditionalColorScale, WorkbookConditionalFormat, WorkbookConditionalThresholdReader } from "./types";

/** @param scale - Shape-checked color scale. @returns Detached settings with portable colors and ordered roles. */
export function copyWorkbookConditionalColorScale(scale: WorkbookConditionalColorScale): WorkbookConditionalColorScale {
  let fixed = -Infinity;
  const { stops } = scale;
  const copied = stops.map((stop, index) => {
    if ((stop.type === "minimum" && index !== 0) || (stop.type === "maximum" && index !== stops.length - 1)
      || (stop.type === "number" && stop.value <= fixed)) {
      throw new WorkbookError("invalid-input", "Use increasing color scale thresholds, with minimum and maximum only at the corresponding ends.");
    }
    if (stop.type === "number") fixed = stop.value;
    const color = stop.color.toUpperCase();
    if (stop.type === "formula") return Object.freeze({ type: stop.type, formula: copyWorkbookLocalPredicate(stop.formula), color });
    return Object.freeze("value" in stop ? { type: stop.type, value: stop.value, color } : { type: stop.type, color });
  });
  return { kind: "colorScale", stops: Object.freeze(copied) };
}

/** @param rule - Validated rule and its complete domains. @param scale - Stops defining the gradient.
 * @param read - Values from the current revision. @param readThreshold - Thresholds calculated with those values.
 * @returns The fill query with a shared numerical scale. */
export function compileWorkbookConditionalColorScale(rule: WorkbookConditionalFormat, scale: WorkbookConditionalColorScale,
  read: (address: WorkbookAddress) => WorkbookCellResult, readThreshold?: WorkbookConditionalThresholdReader): (value: number) => string | undefined {
  const { stops } = scale;
  // Resolve range-wide statistics once. Fixed numeric thresholds require no population scan.
  const distribution = stops.some(stop => stop.type !== "number" && stop.type !== "formula")
    ? workbookConditionalDistribution(rule, read, stops.some(stop => stop.type === "percentile")) : undefined;
  const points = stops.map(stop => {
    if (stop.type === "formula") {
      const value = readThreshold?.(rule.id, stop.formula);
      if (value === undefined) throw new WorkbookError("calculation-unavailable", "Wait for calculation before using conditional colors.");
      return value ?? NaN;
    }
    return "value" in stop ? workbookConditionalThreshold(stop, distribution) : distribution?.[stop.type] ?? NaN;
  });
  const first = points[0]!, last = points.at(-1)!;
  if (points.some(point => !Number.isFinite(point)) || last < first) return () => undefined;
  if (points.length === 3) points[1] = Math.min(last, Math.max(first, points[1]!));
  const colors = stops.map(({ color }) => ({ color, channels: [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16)) }));

  return value => {
    const upper = points.findIndex(point => value <= point);
    if (upper < 0) return colors.at(-1)!.color;
    if (upper === 0 || value === points[upper]) return colors[upper]!.color;
    const lower = upper - 1;
    const proportion = workbookConditionalProportion(value, points[lower]!, points[upper]!);
    const start = colors[lower]!.channels, end = colors[upper]!.channels;
    return "#" + start.map((channel, index) => Math.round(channel + (end[index]! - channel) * proportion).toString(16).padStart(2, "0"))
      .join("").toUpperCase();
  };
}
