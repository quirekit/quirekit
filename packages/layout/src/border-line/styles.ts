import type { QuireBorderLineStyle } from "./types";

/** Word's fixed thin line and small gap of compound borders: 0.75 pt in CSS pixels. */
const thin = 1;
/** Word's fixed thick line of large-gap borders: 1.5 pt in CSS pixels. */
const thick = 2;

/**
 * Line border styles by normalized name. Every line and gap of a double or triple border takes the nominal width;
 * small-gap styles add 0.75 pt lines and gaps to the nominal thick line, medium-gap ones lines and gaps half as wide,
 * and large-gap ones keep fixed lines apart by the nominal width.
 */
const styles = new Map<string, QuireBorderLineStyle>([
  ["single", { rank: 1 }],
  ["thick", { rank: 2 }],
  ["double", { rank: 3, lines: w => [[w, w], [w, 0]] }],
  ["dotted", { rank: 4 }],
  ["dashed", { rank: 5 }],
  ["dotdash", { rank: 6 }],
  ["dotdotdash", { rank: 7 }],
  ["triple", { rank: 8, lines: w => [[w, w], [w, w], [w, 0]] }],
  ["thinthicksmallgap", { rank: 9, lines: w => [[thin, thin], [w, 0]] }],
  ["thickthinsmallgap", { rank: 10, lines: w => [[w, thin], [thin, 0]] }],
  ["thinthickthinsmallgap", { rank: 11, lines: w => [[thin, thin], [w, thin], [thin, 0]] }],
  ["thinthickmediumgap", { rank: 12, lines: w => [[w / 2, w / 2], [w, 0]] }],
  ["thickthinmediumgap", { rank: 13, lines: w => [[w, w / 2], [w / 2, 0]] }],
  ["thinthickthinmediumgap", { rank: 14, lines: w => [[w / 2, w / 2], [w, w / 2], [w / 2, 0]] }],
  ["thinthicklargegap", { rank: 15, lines: w => [[thin, w], [thick, 0]] }],
  ["thickthinlargegap", { rank: 16, lines: w => [[thick, w], [thin, 0]] }],
  ["thinthickthinlargegap", { rank: 17, lines: w => [[thin, w], [thick, w], [thin, 0]] }],
  ["wave", { rank: 18, painted: false }],
  ["doublewave", { rank: 19, painted: false }],
  ["dashsmallgap", { rank: 20 }],
  ["dashdotstroked", { rank: 21, painted: false }],
  ["threedemboss", { rank: 22, painted: false }],
  ["threedengrave", { rank: 23, painted: false }],
  ["outset", { rank: 24, painted: false }],
  ["inset", { rank: 25, painted: false }]
]);

/**
 * Normalizes a border style name for lookup.
 *
 * @param style - Source style name.
 * @returns Lowercase alphanumeric style key.
 */
export function normalizeQuireBorderStyleName(style: string): string {
  return style.trim().toLowerCase().replace(/[^a-z0-9]/gu, "");
}

/**
 * Finds a line border style by name.
 *
 * @param style - Source style name.
 * @returns The style, or undefined for no border, an art border or an unknown name.
 */
export function findQuireBorderLineStyle(style: string): QuireBorderLineStyle | undefined {
  return styles.get(normalizeQuireBorderStyleName(style));
}
