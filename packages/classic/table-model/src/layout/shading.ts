import type { WordTableShading } from "../types";

const percentages = new Set([5, 10, 12, 15, 20, 25, 30, 35, 37, 40, 45, 50, 55, 60, 62, 65, 70, 75, 80, 85, 87, 90, 95]);

/** @param value - Authored color token. @returns Six RGB digits for a concrete color. */
function rgb(value: string | null): string | undefined {
  return value?.match(/^#?([a-f\d]{6})$/iu)?.[1]?.toUpperCase();
}

/**
 * Resolves the visible solid or average percentage fill without changing the two authored colors.
 * @param shading - Effective direct or style cell shading.
 * @returns Concrete display color when the pattern determines one with known colors.
 */
export function wordTableShadingPaintFill(shading: WordTableShading): string | undefined {
  const foreground = rgb(shading.color);
  if (!foreground || !shading.pattern) return undefined;
  if (shading.pattern === "solid") return foreground;
  const background = rgb(shading.fill);
  const match = /^pct(\d+)$/u.exec(shading.pattern);
  if (!background || !match) return undefined;
  const value = Number(match[1]);
  if (!percentages.has(value)) return undefined;
  // The abbreviated OOXML names pct12, pct37, pct62 and pct87 encode eighths.
  const fraction = (value % 25 === 12 ? value + 0.5 : value) / 100;
  const channels = [0, 2, 4].map(offset => {
    const front = parseInt(foreground.slice(offset, offset + 2), 16);
    const back = parseInt(background.slice(offset, offset + 2), 16);
    return Math.round(back + (front - back) * fraction).toString(16).padStart(2, "0");
  });
  return channels.join("").toUpperCase();
}
