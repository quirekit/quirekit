import { runOpacity, themePalette } from "./style.ts";
import {
  getParagraphAlignment, getShapeParagraphCount, getShapeRunCount, getShapeRunFormatEffective, getShapeRunText, type PresentationData, type SlideShapeData
} from "@quirekit/office-kit-pptx";
import type { PptxWarpGradients, PptxWarpGlyph, WarpTextMeasure, PptxWarpRunStyle } from "./types.ts";

/** Pixels per point at 96 DPI. */
const pixelsPerPoint = 96 / 72;

/** @param value - Colour or theme slot read from a run. @param palette - Theme colours. @returns An SVG colour, or null. */
function colour(value: string | null | undefined, palette: Readonly<Record<string, string>>): string | null {
  if (!value) return null;
  if (/^#?[\da-f]{6}$/iu.test(value)) return value.startsWith("#") ? value : `#${value}`;
  return palette[value.replace(/^scheme:/u, "")] ?? null;
}

/**
 * @param format - Effective run format.
 * @param palette - Theme colours.
 * @param gradients - Gradient definitions of the shape, extended when the run is filled with one.
 * @param opacity - Opacity the run's colour states.
 * @returns The run's look for drawing.
 */
function runStyle(format: NonNullable<ReturnType<typeof getShapeRunFormatEffective>>, palette: Readonly<Record<string, string>>, gradients: PptxWarpGradients, opacity: number): PptxWarpRunStyle {
  let fill = colour(format.color, palette) ?? "#000000";
  const textFill = format.textFill;
  if (textFill?.kind === "none") fill = "none";
  else if (textFill?.kind === "gradient") {
    const id = `${gradients.prefix}-${gradients.defs.length}`;
    const angle = textFill.angleDeg ?? 90;
    const radians = angle * Math.PI / 180;
    const [dx, dy] = [Math.cos(radians) / 2, Math.sin(radians) / 2];
    const stops = textFill.stops.map(stop => `<stop offset="${stop.offset}" stop-color="${colour(stop.resolvedColor ?? stop.color, palette) ?? "#000000"}"${stop.opacity === undefined ? "" : ` stop-opacity="${stop.opacity}"`}/>`).join("");
    gradients.defs.push(`<linearGradient id="${id}" x1="${0.5 - dx}" y1="${0.5 - dy}" x2="${0.5 + dx}" y2="${0.5 + dy}">${stops}</linearGradient>`);
    fill = `url(#${id})`;
  }
  const outline = format.outline;
  const stroke = outline && (outline.widthEmu ?? 0) > 0 ? colour(outline.color, palette) : null;
  return {
    size: (format.size ?? 18) * pixelsPerPoint,
    family: `${format.font ? `"${format.font}", ` : ""}${format.fontEastAsian ? `"${format.fontEastAsian}", ` : ""}sans-serif`,
    decoration: [format.underline, format.strike].join("/"),
    bold: format.bold === true, italic: format.italic === true, fill, stroke, strokeWidth: stroke ? (outline!.widthEmu ?? 0) / 9525 : 0, opacity
  };
}

/**
 * Measure a pair only within one run. Word-level shapers split at ordinary
 * spaces, so probe the equivalent nonbreaking separator for pair adjustment.
 * @param previous - Neighbour on the same line.
 * @param text - Next grapheme.
 * @param style - Current run.
 * @param width - Unmodified advance.
 * @param measure - Host font metrics.
 * @returns Additional space before the new character.
 */
function pairSpacing(previous: PptxWarpGlyph | undefined, text: string, style: PptxWarpRunStyle, width: number,
  measure: WarpTextMeasure): number {
  if (!previous || previous.style !== style || previous.text.length + text.length !== 2 || !/^[\p{Script=Latin} ]{2}$/u.test(previous.text + text)) return 0;
  const pair = (previous.text + text).replace(/ /gu, "\u00a0");
  let metrics: ReturnType<WarpTextMeasure>;
  try {
    metrics = measure(pair, style);
  } catch {
    // Custom hosts may only be able to resolve a single grapheme.
    return 0;
  }
  const delta = (typeof metrics === "number" ? metrics : metrics.widthPx) - previous.width - width;
  // A cluster-only host may return the width of one character for a pair.
  return Math.abs(delta) < Math.min(width, previous.width) / 2 ? delta : 0;
}

const clusters = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/**
 * Reads a shape's text as lines of styled glyphs: paragraphs and line breaks start lines.
 * @param presentation - Deck, for theme colours.
 * @param shape - Text shape.
 * @param measure - Measures glyph advances.
 * @param gradients - Gradient definitions the glyphs need.
 * @returns Lines of glyphs.
 */
export function warpLines(presentation: PresentationData, shape: SlideShapeData, measure: WarpTextMeasure, gradients: PptxWarpGradients): PptxWarpGlyph[][] {
  const palette = themePalette(presentation);
  const lines: PptxWarpGlyph[][] = [];
  for (let paragraph = 0; paragraph < getShapeParagraphCount(shape); paragraph += 1) {
    const alignment = getParagraphAlignment(shape, paragraph);
    const align = alignment === "ctr" ? "center" : alignment === "l" ? "start" : alignment === "r" ? "end" : undefined;
    let line: PptxWarpGlyph[] = [];
    for (let run = 0; run < getShapeRunCount(shape, paragraph); run += 1) {
      const format = getShapeRunFormatEffective(presentation, shape, paragraph, run) ?? {};
      const style = runStyle(format, palette, gradients, runOpacity(shape, paragraph, run));
      const threshold = format.kern ?? 1200;
      const kerning = threshold > 0 && (format.size ?? 18) * 100 >= threshold;
      for (const { segment: character } of clusters.segment(getShapeRunText(shape, paragraph, run))) {
        if (character === "\n" || character === "\v" || character === "\r" || character === "\r\n") {
          lines.push(line);
          line = [];
          continue;
        }
        const metrics = measure(character, style);
        const { widthPx, inkAscentPx, inkDescentPx } = typeof metrics === "number" ? { widthPx: metrics } : metrics;
        const spacingBefore = kerning ? pairSpacing(line.at(-1), character, style, widthPx, measure) : 0;
        line.push({ text: character, style, width: widthPx, ...(align && { align }), ...(spacingBefore && { spacingBefore }),
          ...(inkAscentPx !== undefined && inkDescentPx !== undefined && { inkAscent: inkAscentPx, inkDescent: inkDescentPx }) });
      }
    }
    lines.push(line);
  }
  return lines;
}

/**
 * Measures with a canvas in a browser, or estimates outside one: ideographs a full em, other characters a little over half.
 * @returns The measurer.
 */
export function defaultWarpMeasure(): WarpTextMeasure {
  const context = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  return (text, style) => {
    if (!context) return style.size * (/[⺀-鿿가-힯＀-￯]/u.test(text) ? 1 : 0.56);
    context.font = `${style.italic ? "italic " : ""}${style.bold ? "bold " : ""}${style.size}px ${style.family}`;
    const metrics = context.measureText(text);
    return { widthPx: metrics.width, inkAscentPx: metrics.actualBoundingBoxAscent, inkDescentPx: metrics.actualBoundingBoxDescent };
  };
}
