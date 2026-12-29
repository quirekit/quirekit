import { findQuireBorderLineStyle } from "./styles";
import type { QuireBorderLine } from "./types";

/**
 * Lays out the lines of a border style as Word draws them. A style names its lines from the bottom to the top of a
 * horizontal border and from the right to the left of a vertical one.
 *
 * @param style - Border style; a style without a layout of its own, or none, is one line.
 * @param width - Nominal border width.
 * @returns Lines in name order.
 */
export function resolveQuireBorderLines(style: string | undefined, width: number): readonly QuireBorderLine[] {
  const pattern = (style === undefined ? undefined : findQuireBorderLineStyle(style)?.lines?.(width)) ?? [[width, 0] as const];
  let start = 0;
  return pattern.map(([line, gap]) => {
    const placed = { start, width: line };
    start += line + gap;
    return placed;
  });
}

/**
 * Resolves how much room a border style's lines and gaps take across the border.
 *
 * @param style - Border style. @param width - Nominal border width.
 * @returns Width of all its lines and gaps.
 */
export function resolveQuireBorderLineBand(style: string | undefined, width: number): number {
  const last = resolveQuireBorderLines(style, width).at(-1)!;
  return last.start + last.width;
}

/**
 * @param style - Border style name.
 * @returns Whether it is a line style of the standard, not an art border or an absent one.
 */
export function isQuireLineBorderStyle(style: string): boolean {
  return findQuireBorderLineStyle(style) !== undefined;
}

/**
 * @param style - Border style name.
 * @returns Whether painters draw the style as it is, not as a plain line in its place.
 */
export function isQuireBorderStylePainted(style: string): boolean {
  const line = findQuireBorderLineStyle(style);
  return line !== undefined && line.painted !== false;
}
