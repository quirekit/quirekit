import type { DrawingPatternFill } from "@quirekit/drawing-geometry";
import { fillKindNames, gradientTypeNames, paintName } from "./copy";
import { createPaintGradient, createPaintGradientPresets, matchPaintGradientPreset, matchPaintStart, paintStarts } from "./gradient";
import { paintPatternImage } from "./image";
import type { PaintChoice, PaintFill, PaintFillKind, PaintFillOptions, PaintGradientType, PaintLocale } from "./types";

/** Color a fill starts with when nothing says otherwise. */
const fallbackColor = "#4472C4";
const gradientTypes = Object.keys(gradientTypeNames) as PaintGradientType[];

/** Patterns offered, with their names. */
const patterns = [
  ["pct10", "10%", "10%"], ["pct25", "25%", "25%"], ["pct50", "50%", "50%"], ["pct75", "75%", "75%"],
  ["ltHorz", "浅色横线", "Light horizontal"], ["ltVert", "浅色竖线", "Light vertical"], ["dkHorz", "深色横线", "Dark horizontal"], ["dkVert", "深色竖线", "Dark vertical"],
  ["ltDnDiag", "浅色下对角线", "Light downward diagonal"], ["ltUpDiag", "浅色上对角线", "Light upward diagonal"],
  ["dkDnDiag", "深色下对角线", "Dark downward diagonal"], ["dkUpDiag", "深色上对角线", "Dark upward diagonal"],
  ["smGrid", "小网格", "Small grid"], ["lgGrid", "大网格", "Large grid"], ["smCheck", "小棋盘", "Small checker board"], ["lgCheck", "大棋盘", "Large checker board"],
  ["diagCross", "对角交叉", "Diagonal cross"], ["horzBrick", "横向砖形", "Horizontal brick"], ["diagBrick", "对角砖形", "Diagonal brick"], ["zigZag", "之字形", "Zig zag"],
  ["wave", "波浪线", "Wave"], ["dotGrid", "点式网格", "Dotted grid"], ["trellis", "棚架", "Trellis"], ["plaid", "格子布", "Plaid"]
] as const;

/**
 * Turns a fill into another kind, starting from the color it has.
 *
 * @param fill - Current fill; undefined when several differ.
 * @param kind - New kind.
 * @param theme - Accent colors of the document.
 * @returns New fill.
 */
export function changePaintFillKind(fill: PaintFill | undefined, kind: PaintFillKind, theme: readonly string[]): PaintFill {
  if (kind === "none") return { kind };
  const color = readColor(fill) ?? theme[0] ?? fallbackColor;
  if (kind === "solid") return { kind, color, opacity: 1 };
  if (kind === "pattern") return { kind, pattern: { preset: "ltUpDiag", foreground: color, background: "#FFFFFF" } };
  // Text is usually black, which makes a dull gradient; the first theme color is a better start.
  const base = isGrey(color) ? theme[0] ?? fallbackColor : color;
  return { kind, gradient: createPaintGradient(base) };
}

/** @param fill - Fill. @returns The color that stands for it. */
function readColor(fill: PaintFill | undefined): string | undefined {
  return fill?.kind === "solid" ? fill.color : fill?.kind === "gradient" ? fill.gradient.stops.at(-1)?.color : fill?.kind === "pattern" ? fill.pattern.foreground : undefined;
}

/** @param color - `#RRGGBB`. @returns Whether it has no hue. */
function isGrey(color: string): boolean {
  return color.slice(1, 3) === color.slice(3, 5) && color.slice(3, 5) === color.slice(5, 7);
}

/**
 * Collects everything the fill settings show.
 *
 * @param locale - Language of the labels.
 * @param fill - Current fill; undefined when several differ.
 * @param options - What the host offers.
 * @returns Choices and which of them are current; nothing is chosen for an undefined fill.
 */
export function projectPaintFill(locale: PaintLocale, fill: PaintFill | undefined, options: PaintFillOptions) {
  const kinds = options.kinds.map(kind => ({ value: kind, label: paintName(locale, fillKindNames[kind]) }));
  const gradient = fill?.kind === "gradient" ? fill.gradient : undefined, pattern = fill?.kind === "pattern" ? fill.pattern : undefined;
  const presets = gradient ? createPaintGradientPresets(locale, options.theme) : [];
  return {
    kinds, kind: fill?.kind ?? "",
    gradient: gradient && {
      presets, preset: matchPaintGradientPreset(presets, gradient),
      types: gradientTypes.map(type => ({ value: type, label: paintName(locale, gradientTypeNames[type]) })),
      starts: gradient.type === "circle" || gradient.type === "rect" ? paintStarts(locale) : [], start: matchPaintStart(gradient)
    },
    patterns: pattern ? patterns.map(([preset, ...name]): PaintChoice<DrawingPatternFill> => {
      const result = { ...pattern, preset };
      return { value: preset, label: paintName(locale, name), result, image: paintPatternImage(result) };
    }) : []
  };
}

/** @param color - `#RRGGBB` or another CSS color a picker gives. @returns `#RRGGBB` in capitals, or undefined for anything else. */
export function readPaintColor(color: string): string | undefined {
  return /^#[\da-f]{6}/iu.test(color) ? color.slice(0, 7).toUpperCase() : undefined;
}

/** @param opacity - Opacity from zero through one. @returns Transparency in whole percent. */
export function paintTransparency(opacity: number): number {
  return Math.round((1 - opacity) * 100);
}

/** @param transparency - Transparency in percent. @returns Opacity from zero through one. */
export function paintOpacity(transparency: number): number {
  return Math.round(100 - transparency) / 100;
}
