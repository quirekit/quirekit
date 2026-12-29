import { whiteboardRecord } from "@quirekit/whiteboard";
import type { Item } from "../../model/types";

/** @param item - Immutable stroke. @param count - Retained sample count.
 * @returns Pressure and tilt functions indexed by the same position as the path.
 */
export function penSamples(item: Item, count: number) {
  const extra = whiteboardRecord(item.customData) ? item.customData : {};
  const response = typeof extra.quirekitPressure === "number" ? Math.max(0, Math.min(2, extra.quirekitPressure / 50)) : 1;
  const series =
    item.simulatePressure === false && Array.isArray(item.pressures) && item.pressures.length === count
      ? item.pressures
      : undefined;
  const inclinations = Array.isArray(extra.quirekitTilt) && extra.quirekitTilt.length === count ? extra.quirekitTilt : undefined;
  return {
    measured: !!series,
    response,
    /** @param i - Sample index. @returns Force around a neutral half-pressure. */
    pressure(i: number): number {
      return series ? Math.min(1, Math.max(0, 0.5 + ((Number(series[i]) || 0) - 0.5) * response)) : 0.5;
    },
    /** @param i - Sample index. @returns Bounded fraction of maximum tilt. */
    tilt(i: number): number {
      return inclinations ? Math.min(1, Math.max(0, Number(inclinations[i]) || 0)) : 0;
    }
  };
}
