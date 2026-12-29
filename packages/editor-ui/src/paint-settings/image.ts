import {
  readDrawingPatternRows, resolveDrawingDash, resolveDrawingGradient, type DrawingGradient, type DrawingPaintPoint, type DrawingPatternFill
} from "@quirekit/drawing-geometry";
import type { PaintFill, PaintOutline, PaintShadow } from "./types";

/** Pixels across one pattern tile. */
const patternTile = 8;
/** Side of the pictures of a current value. */
const swatchSize = 24;

/** @param width - Width. @param height - Height. @param content - SVG markup. @returns CSS image. */
function image(width: number, height: number, content: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${content}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Pictures a gradient the way the document paints it.
 *
 * @param gradient - Gradient.
 * @param width - Width of the picture.
 * @param height - Height of the picture.
 * @returns CSS image.
 */
export function paintGradientImage(gradient: DrawingGradient, width: number, height: number): string {
  const outline = [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }];
  const paint = resolveDrawingGradient(gradient, 1, { rect: { x: 0, y: 0, width, height }, outline, reach: 0 });
  const stops = paint.stops.map(stop => `<stop offset="${stop.offset}" stop-color="${stop.color}"/>`).join("");
  const axis = (id: string, from: DrawingPaintPoint, to: DrawingPaintPoint) =>
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}">${stops}</linearGradient>`;
  const area = `<rect width="${width}" height="${height}" fill="url(#p)"/>`;
  if (paint.kind === "linear") return image(width, height, axis("p", paint.from, paint.to) + area);
  if (paint.kind === "radial") {
    return image(width, height, `<radialGradient id="p" gradientUnits="userSpaceOnUse" cx="${paint.center.x}" cy="${paint.center.y}" r="${paint.radius}">${stops}</radialGradient>${area}`);
  }
  return image(width, height, `<g shape-rendering="crispEdges">${paint.facets.map(({ points, from, to }, index) => {
    const corners = points.map(point => `${point.x},${point.y}`).join(" ");
    return from.x === to.x && from.y === to.y ? `<polygon points="${corners}" fill="${paint.stops[0]!.color}"/>`
      : `${axis(`p${index}`, from, to)}<polygon points="${corners}" fill="url(#p${index})"/>`;
  }).join("")}</g>`);
}

/** @param pattern - Pattern. @returns CSS image of a square two tiles wide. */
export function paintPatternImage(pattern: DrawingPatternFill): string {
  const rows = readDrawingPatternRows(pattern.preset) ?? [], size = patternTile * 2;
  const cells = rows.flatMap((row, y) => Array.from({ length: patternTile }, (_, x) => row & 0x80 >> x ? `M${x} ${y}h1v1h-1z` : "")).join("");
  return image(size, size, `<g shape-rendering="crispEdges"><pattern id="p" width="8" height="8" patternUnits="userSpaceOnUse">`
    + `<path fill="${pattern.background}" d="M0 0h8v8H0z"/><path fill="${pattern.foreground}" d="${cells}"/></pattern><path fill="url(#p)" d="M0 0h${size}v${size}H0z"/></g>`);
}

/** @param fill - Fill other than none. @returns CSS image of a square filled with it. */
export function paintFillImage(fill: Exclude<PaintFill, { readonly kind: "none" }>): string {
  if (fill.kind === "gradient") return paintGradientImage(fill.gradient, swatchSize, swatchSize);
  return fill.kind === "pattern" ? paintPatternImage(fill.pattern)
    : image(swatchSize, swatchSize, `<path fill="${fill.color}" fill-opacity="${fill.opacity}" d="M0 0h${swatchSize}v${swatchSize}H0z"/>`);
}

/** @param outline - Outline. @returns CSS image of a square with it, its width kept within what the picture can show. */
export function paintOutlineImage({ color, opacity, width, dash }: PaintOutline): string {
  const line = Math.min(4, Math.max(1, width)), dashes = resolveDrawingDash(dash, line);
  const side = swatchSize - line - 2, start = line / 2 + 1;
  return image(swatchSize, swatchSize, `<rect x="${start}" y="${start}" width="${side}" height="${side}" fill="none" stroke="${color}" stroke-opacity="${opacity}" `
    + `stroke-width="${line}"${dashes ? ` stroke-dasharray="${dashes.join(" ")}"` : ""}/>`);
}

/** @param shadow - Shadow. @returns CSS image of a square that casts it; blur and distance only as far as the picture can show them. */
export function paintShadowImage({ color, opacity, blur, distance, direction }: PaintShadow): string {
  const angle = direction * Math.PI / 180, offset = Math.min(3, distance);
  return image(swatchSize, swatchSize, `<filter id="s" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="${round(Math.cos(angle) * offset)}" dy="${round(Math.sin(angle) * offset)}" `
    + `stdDeviation="${Math.min(2, blur / 2)}" flood-color="${color}" flood-opacity="${opacity}"/></filter><rect x="5" y="5" width="14" height="14" fill="#FFFFFF" stroke="#8A8F98" filter="url(#s)"/>`);
}

/** @param value - Length. @returns It without the noise of the calculation. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}
