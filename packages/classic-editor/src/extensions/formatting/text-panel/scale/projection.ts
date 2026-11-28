import type { QuireMarkCanvasStyle } from "@quirekit/core";

/**
 * Projects the effective width percentage of the selected text.
 * @param styles - Inherited and direct deltas for each selected segment.
 * @returns Uniform percentage or null for mixed selection.
 */
export function projectTextScale(styles: readonly (readonly QuireMarkCanvasStyle[])[]): number | null {
  const values = styles.map(deltas => {
    let ratio = 1;
    for (const delta of deltas) if (delta.horizontalScale !== undefined) ratio = delta.horizontalScale;
    return Math.round(ratio * 100);
  });
  const first = values[0] ?? 100;
  return values.every(value => value === first) ? first : null;
}

/**
 * Projects the effective raise (positive) or lowering of the selected text, in points.
 * @param styles - Inherited and direct deltas for each selected segment.
 * @returns Uniform offset or null for mixed selection.
 */
export function projectTextPosition(styles: readonly (readonly QuireMarkCanvasStyle[])[]): number | null {
  const values = styles.map(deltas => {
    let points = 0;
    for (const delta of deltas) {
      const match = /^(-?\d+(?:\.\d+)?)pt$/u.exec(delta.baselineOffset ?? "");
      if (match) points = Number(match[1]);
    }
    return points;
  });
  const first = values[0] ?? 0;
  return values.every(value => value === first) ? first : null;
}
