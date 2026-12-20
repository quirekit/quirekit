import {
  createDrawingWarpRasterSource, drawingWarpPaintGroups, measureDrawingWarpInk, projectDrawingWarpGlyphs, readDrawingWarpInk, resolveDrawingTextWarp,
  type DrawingGeometryPoint, type DrawingGeometrySegment, type DrawingWarpInkGlyph, type DrawingWarpInkSource
} from "@quirekit/drawing-geometry";
import { slideSampling } from "./sampling.ts";
import { placeWarpedGlyphs } from "./glyphs.ts";
import type { PptxWarpArea, PptxWarpGlyph, PptxWarpRunStyle, PptxWarpShape } from "./types.ts";

/** @returns A per-render sampler for browser fonts without accessible outline data. */
export function browserWarpOutlines(): DrawingWarpInkSource | undefined {
  if (typeof document === "undefined") return undefined;
  let canvas: HTMLCanvasElement | undefined;
  return createDrawingWarpRasterSource((text, font, w, h, x, y) => {
    canvas ??= document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return undefined;
    context.font = font;
    context.fillText(text, x, y);
    return context.getImageData(0, 0, w, h).data;
  });
}

/** @param p - Local coordinate. @returns Coordinate pair at subpixel precision. */
function point(p: DrawingGeometryPoint): string {
  return Math.round(p.x * 1000) / 1000 + " " + Math.round(p.y * 1000) / 1000;
}

/** @param segment - Projected path operation. @returns SVG command preserving Bézier degrees. */
function path(segment: DrawingGeometrySegment): string {
  switch (segment.kind) {
    case "move-to": return "M" + point(segment.point);
    case "line-to": return "L" + point(segment.point);
    case "quadratic-curve-to": return "Q" + point(segment.control) + " " + point(segment.point);
    case "bezier-curve-to": return "C" + point(segment.control1) + " " + point(segment.control2) + " " + point(segment.point);
    case "close-path": return "Z";
  }
}

/** @param a - Previous run. @param b - Next run. @returns Whether contours share one fill. */
function sameWarpPaint(a: PptxWarpRunStyle, b: PptxWarpRunStyle): boolean {
  return a === b || (a.family === b.family && a.size === b.size && a.bold === b.bold && a.italic === b.italic
    && a.fill === b.fill && a.stroke === b.stroke && a.strokeWidth === b.strokeWidth
    && a.opacity === b.opacity && a.decoration === b.decoration);
}

/** @param text - User text. @returns Text safe inside a double-quoted SVG attribute. */
function label(text: string): string {
  return text.replace(/&/gu, "&amp;").replace(/"/gu, "&quot;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");
}

/**
 * Lays out the complete text body before projecting glyph contours. If any
 * cluster cannot be represented, leave the whole shape to the text renderer.
 * @param lines - Measured lines in drawing order.
 * @param area - Inner text box in slide pixels.
 * @param shape - Transform and source guides.
 * @param source - Host font service.
 * @returns Styled projected paths, or undefined for ordinary cluster paint.
 */
export function drawWarpOutlines(lines: PptxWarpGlyph[][], area: PptxWarpArea, shape: PptxWarpShape,
  source: DrawingWarpInkSource | undefined): string | undefined {
  if (!source || !shape.source || lines.reduce((n, row) => n + row.length, 0) > 2048) return undefined;
  if (!(area.width > 0 && area.height > 0)) return undefined;
  let remaining = 160000;
  const widths = lines.map(row => row.reduce((sum, g) => sum + g.width + (g.spacingBefore ?? 0), 0));
  const max = widths.reduce((w, next) => Math.max(w, next), 0);
  const glyphs: DrawingWarpInkGlyph[] = [];
  const original: PptxWarpGlyph[] = [];
  let top = 0;
  for (const [line, row] of lines.entries()) {
    const size = row.reduce((s, g) => Math.max(s, g.style.size), 0) || lines[0]?.[0]?.style.size || 16;
    const align = row[0]?.align ?? "start";
    let x = (max - widths[line]!) * (align === "center" ? 0.5 : align === "end" ? 1 : 0);
    for (const g of row) {
      const { text, style, width } = g;
      const font = (style.italic ? "italic " : "") + (style.bold ? "bold " : "") + style.size + "px " + style.family;
      const segments = readDrawingWarpInk(source, { text, size: style.size, width, font });
      if (!segments || segments.length > remaining) return undefined;
      remaining -= segments.length;
      if (shape.kind === "path" && segments.length && !measureDrawingWarpInk(segments)) return undefined;
      x += g.spacingBefore ?? 0;
      glyphs.push({ line, align, x, y: top + size, width, segments });
      original.push(g);
      x += width;
    }
    top += size * 1.2;
  }
  // An independent baseline rotates intact glyphs. Only paired edges
  // distort their strokes. Both paint in the same local text rectangle.
  const placements = shape.kind === "path" ? placeWarpedGlyphs(lines, { ...area, x: 0, y: 0 }, shape, "slide") : undefined;
  const geometry = placements ? undefined : resolveDrawingTextWarp(shape.source, area.width, area.height, slideSampling(shape));
  const contours = placements ? glyphs.map(g => g.segments) : geometry && projectDrawingWarpGlyphs(geometry, glyphs);
  if (!contours) return undefined;
  // A path-following glyph has its own local matrix. Envelopes already share
  // slide coordinates, so crossing contours can cancel within one paint span.
  const indices = contours.map((_, i) => i);
  const groups = placements ? indices.map(i => [i]) : drawingWarpPaintGroups(indices,
    (i, j) => glyphs[i]!.line === glyphs[j]!.line && sameWarpPaint(original[i]!.style, original[j]!.style),
    i => measureDrawingWarpInk(contours[i]!), i => original[i]!.style.fill.startsWith("url("));
  const markup = groups.map(group => {
    const index = group.find(i => contours[i]!.length > 0);
    if (index === undefined) return "";
    const data = group.map(i => contours[i]!.map(path).join("")).join("");
    const { style, width } = original[index]!;
    let transform = "";
    const placement = placements?.[index];
    if (placement) {
      const { x, y, matrix: [a, b, c, d] } = placement;
      const matrix = [a, b, c, d, x - a * width / 2, y - b * width / 2];
      transform = ' transform="matrix(' + matrix.join(" ") + ')"';
    }
    const stroke = style.stroke ? ' stroke="' + style.stroke + '" stroke-width="' + style.strokeWidth + '" paint-order="stroke"' : "";
    const opacity = style.opacity < 1 ? ' opacity="' + style.opacity + '"' : "";
    return '<path data-pptx-warp-outline="' + index + '" d="' + data + '" fill-rule="evenodd" fill="' + style.fill + '"' + transform + stroke + opacity + '/>';
  }).join("");
  const text = lines.map(row => row.map(g => g.text).join("")).join("\n");
  return markup ? '<g transform="translate(' + point(area) + ')" role="img" aria-label="' + label(text) + '">' + markup + '</g>' : undefined;
}
