import type { QuireTableShading } from "@quirekit/layout/table";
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

/**
 * Word's 8x8 hatch bitmaps, measured from the pattern tiles in Word's PDF export; bit 7 is the left cell.
 * See docs/research/word-table-shading-patterns.zh-CN.md.
 */
const hatches: Readonly<Record<string, readonly number[]>> = {
  horzStripe: [0xff, 0xff, 0xff, 0xff, 0, 0, 0, 0],
  vertStripe: [0xf0, 0xf0, 0xf0, 0xf0, 0xf0, 0xf0, 0xf0, 0xf0],
  reverseDiagStripe: [0xf0, 0x78, 0x3c, 0x1e, 0x0f, 0x87, 0xc3, 0xe1],
  diagStripe: [0x0f, 0x1e, 0x3c, 0x78, 0xf0, 0xe1, 0xc3, 0x87],
  horzCross: [0xf0, 0xf0, 0xf0, 0xf0, 0x0f, 0x0f, 0x0f, 0x0f],
  diagCross: [0xff, 0x7e, 0x3c, 0x7e, 0xff, 0xe7, 0xc3, 0xe7],
  thinHorzStripe: [0xff, 0xff, 0, 0, 0, 0, 0, 0],
  thinVertStripe: [0xc0, 0xc0, 0xc0, 0xc0, 0xc0, 0xc0, 0xc0, 0xc0],
  thinReverseDiagStripe: [0xc0, 0x60, 0x30, 0x18, 0x0c, 0x06, 0x03, 0x81],
  thinDiagStripe: [0x03, 0x06, 0x0c, 0x18, 0x30, 0x60, 0xc0, 0x81],
  thinHorzCross: [0xff, 0xff, 0xc0, 0xc0, 0xc0, 0xc0, 0xc0, 0xc0],
  thinDiagCross: [0xd8, 0x70, 0x70, 0xd8, 0x8d, 0x07, 0x07, 0x8d]
};

/** One hatch cell is a 300 dpi device pixel (0.24 pt), in CSS pixels. */
const hatchCellSize = 0.24 * 96 / 72;

/** Word hatch pattern tokens, in the order Word's shading dialog lists them. */
export const wordTableHatchPatterns: readonly string[] = Object.keys(hatches);

/**
 * Resolves a hatched shading into its bitmap tile and average color; automatic colors paint black on white.
 * @param shading - Effective direct or style cell shading.
 * @returns Pattern and average fill, or undefined for solid, percentage and unknown patterns.
 */
export function wordTableShadingPaintPattern(
  shading: WordTableShading
): { readonly pattern: NonNullable<QuireTableShading["paintPattern"]>; readonly average: string } | undefined {
  const rows = shading.pattern ? hatches[shading.pattern] : undefined;
  const foreground = shading.color === null || shading.color === "auto" ? "000000" : rgb(shading.color);
  const background = shading.fill === null || shading.fill === "auto" ? "FFFFFF" : rgb(shading.fill);
  if (!rows || !foreground || !background) return undefined;
  const coverage = rows.reduce((sum, row) => sum + row.toString(2).replaceAll("0", "").length, 0) / 64;
  const average = [0, 2, 4].map((offset) => {
    const front = parseInt(foreground.slice(offset, offset + 2), 16);
    const back = parseInt(background.slice(offset, offset + 2), 16);
    return Math.round(back + (front - back) * coverage).toString(16).padStart(2, "0");
  }).join("").toUpperCase();
  return {
    pattern: { rows, cellSize: hatchCellSize, foreground: `#${foreground}`, background: `#${background}` },
    average
  };
}
