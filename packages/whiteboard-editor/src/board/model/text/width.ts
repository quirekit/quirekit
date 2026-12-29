import type { Item } from "../types";
import { layoutText } from "../objects";

/**
 * Reflow from hard breaks, holding the opposite top corner in world space.
 * @param source - Current text layout including any uncommitted typing.
 * @param width - Target in scene units, omitted for automatic sizing.
 * @param anchor - Fixed fraction of the original top edge.
 * @returns Reflowed independent text.
 */
export function textWidth(
  source: Item,
  width?: number,
  anchor = source.textAlign === "right" ? 1 : source.textAlign === "center" ? 0.5 : 0
): Item {
  const result = layoutText({ ...source, autoResize: width === undefined, width: width ?? source.width });
  const angle = Number(source.angle ?? 0);
  const dx = (result.width - source.width) * (0.5 - anchor);
  const dy = (result.height - source.height) / 2;
  result.x += dx * Math.cos(angle) - dy * Math.sin(angle) + (source.width - result.width) / 2;
  result.y += dx * Math.sin(angle) + dy * Math.cos(angle) - dy;
  return result;
}
