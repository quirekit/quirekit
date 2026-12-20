import { getShapeBoundsResolved, getShapeKind, getShapeBodyPrEffective, type SlideShapeData, getShapeId, getShapeTextWarp, getSlideShapes, type PresentationData, type SlideData } from "@quirekit/office-kit-pptx";
import type { ProjectedGlyph, PptxWarpArea, PptxWarpProfile, WarpTextMeasure, PptxWarpGradients } from "./types.ts";
import { browserWarpOutlines, drawWarpOutlines } from "./outlines.ts";
import type { DrawingWarpInkSource } from "@quirekit/drawing-geometry";
import { placeWarpedGlyphs } from "./glyphs.ts";
import { slideWarpShape } from "./shapes.ts";
import { defaultWarpMeasure, warpLines } from "./text.ts";

/**
 * Reads a shape's WordArt transform from its text body.
 * @param shape - Shape.
 * @returns The preset, or null for straight text including unadjusted `textPlain`.
 */
export function readTextWarp(shape: SlideShapeData): string | null {
  const source = getShapeTextWarp(shape);
  return source && (source.preset !== "textPlain" || slideWarpShape(source)) ? source.preset : null;
}

/** EMU per slide pixel. */
const emuPerPixel = 9525;

/** @param text - Character. @returns It escaped for SVG text. */
const escape = (text: string) => text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");
/** @param value - Number. @returns It with two decimals at most. */
const round = (value: number) => String(Math.round(value * 100) / 100);

/** @param glyph - Placed glyph. @returns Its SVG text element. */
function glyphMarkup({ glyph, x, y, matrix }: ProjectedGlyph): string {
  const { style } = glyph;
  const stroke = style.stroke ? ` stroke="${style.stroke}" stroke-width="${round(style.strokeWidth)}" paint-order="stroke"` : "";
  const transform = [...matrix.map(value => Math.round(value * 1e6) / 1e6), round(x), round(y)].join(" ");
  return `<text x="0" y="0" text-anchor="middle" transform="matrix(${transform})"`
    + ` font-size="${round(style.size)}" font-family='${escape(style.family).replace(/'/gu, "&apos;")}'${style.bold ? ' font-weight="bold"' : ""}${style.italic ? ' font-style="italic"' : ""}`
    + ` fill="${style.fill}"${style.opacity < 1 ? ` opacity="${style.opacity}"` : ""}${stroke}>${escape(glyph.text)}</text>`;
}

/** @param svg - Markup. @param at - Offset of a start tag. @param tag - Its name. @returns Offset just past its matching end tag, or -1. */
function elementEnd(svg: string, at: number, tag: string): number {
  const tags = new RegExp(`<${tag}[\\s>]|<\\/${tag}>`, "gu");
  tags.lastIndex = at;
  let depth = 0;
  for (let match = tags.exec(svg); match; match = tags.exec(svg)) {
    depth += match[0] === `</${tag}>` ? -1 : 1;
    if (depth === 0) return match.index + tag.length + 3;
  }
  return -1;
}

/**
 * Swaps a shape's straight text for warped glyphs inside the same transform: the HTML text box, or every SVG paragraph.
 * @param svg - Slide markup.
 * @param id - Shape id.
 * @param markup - Warped text.
 * @returns The markup with the swap, or unchanged when the shape's text is not found.
 */
function swapText(svg: string, id: number, markup: string): string {
  const start = svg.indexOf(`<g data-pptx-shape-id="${id}"`);
  const end = start < 0 ? -1 : elementEnd(svg, start, "g");
  if (end < 0) return svg;
  let shape = svg.slice(start, end);
  // Effect text has both a transparent HTML layer and visible SVG paragraph groups; both give way to the warped glyphs.
  const object = shape.search(/<foreignObject\b[^>]*>(?=[\s\S]*?data-pptx-paragraph)/u);
  let placed = object >= 0;
  if (placed) shape = shape.slice(0, object) + markup + shape.slice(elementEnd(shape, object, "foreignObject"));
  for (let at = shape.indexOf("<g data-pptx-paragraph="); at >= 0; at = shape.indexOf("<g data-pptx-paragraph=")) {
    const next = elementEnd(shape, at, "g");
    if (next <= at) return svg;
    shape = shape.slice(0, at) + (placed ? "" : markup) + shape.slice(next);
    placed = true;
  }
  if (!placed) return svg;
  return svg.slice(0, start) + shape + svg.slice(end);
}

/**
 * Draws WordArt transforms the slide renderer lays out straight: each shape whose text body names a known transform has
 * its text replaced by glyphs bent along the transform's path or between its curves, in the shape's text area.
 * @param presentation - Deck.
 * @param slide - Slide the markup shows.
 * @param svg - Rendered slide.
 * @param measure - Measures glyph advances; a canvas in browsers by default.
 * @param outlines - Host glyph contours, with a browser coverage fallback.
 * @param profile - Optional endpoint measurements for unadjusted templates.
 * @returns The markup with warped text.
 */
export function drawTextWarps(presentation: PresentationData, slide: SlideData, svg: string, measure: WarpTextMeasure = defaultWarpMeasure(),
  outlines: DrawingWarpInkSource | undefined = browserWarpOutlines(), profile?: PptxWarpProfile): string {
  let out = svg;
  for (const shape of getSlideShapes(slide)) {
    const source = getShapeKind(shape) === "shape" ? getShapeTextWarp(shape) : null;
    if (!source) continue;
    const warp = source.preset;
    const bend = slideWarpShape(source);
    const frame = bend ? getShapeBoundsResolved(presentation, shape) : null;
    if (!bend || !frame) continue;
    const margins = getShapeBodyPrEffective(presentation, shape).margins;
    const [left, top, right, bottom] = [margins.left ?? 91440, margins.top ?? 45720, margins.right ?? 91440, margins.bottom ?? 45720];
    const area: PptxWarpArea = {
      x: (frame.x + left) / emuPerPixel, y: (frame.y + top) / emuPerPixel,
      width: (frame.w - left - right) / emuPerPixel, height: (frame.h - top - bottom) / emuPerPixel
    };
    const gradients: PptxWarpGradients = { defs: [], prefix: `pptx-warp-${getShapeId(shape)}` };
    const lines = warpLines(presentation, shape, measure, gradients);
    const omitLast = !Object.keys(source.adjustments ?? {}).length ? profile?.(warp, area.width, area.height) : undefined;
    const sampled = omitLast ? { ...bend, omitLast } : bend;
    const markup = drawWarpOutlines(lines, area, sampled, outlines)
      ?? placeWarpedGlyphs(lines, area, sampled, "slide").map(glyphMarkup).join("");
    if (!markup) continue;
    const defs = gradients.defs.length > 0 ? `<defs>${gradients.defs.join("")}</defs>` : "";
    out = swapText(out, getShapeId(shape), `<g data-pptx-warp="${warp}">${defs}${markup}</g>`);
  }
  return out;
}
