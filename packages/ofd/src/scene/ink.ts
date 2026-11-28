import { create, type Font, type FontCollection } from "fontkit";
import type { OFDBox, OFDMatrix } from "../model/types";
import { ofdSyntheticItalicSlant } from "../text/emphasis";
import type { OFDSceneDocument, OFDSceneGraphic, OFDSceneText, OFDSceneTextOutline } from "./types";

/** Ink of a text drawing that a reader clipping to its Boundary would not draw. */
export interface OFDTextInkOverflow {
  /** Source drawing identity. */
  readonly key: string;
  /** Zero-based page index. */
  readonly page: number;
  /** Drawn characters, for reports. */
  readonly text: string;
  /** Millimetres of ink beyond each edge of the Boundary; edges within it are omitted. */
  readonly overflow: {
    readonly left?: number;
    readonly right?: number;
    readonly top?: number;
    readonly bottom?: number;
  };
}

/** Options of the ink check. */
export interface OFDTextInkOptions {
  /** Ink allowed past an edge, in millimetres; 0.05 by default. */
  readonly tolerance?: number;
}

const faces = new WeakMap<Uint8Array, Font | null>();

/**
 * Measures positioned glyph outline extrema for solid, untransformed text.
 * Uses exact curve bounds and refuses fallback glyphs, strokes, effects or ambiguous mappings.
 * @param text - One fixed-layout text object from the scene reader.
 * @returns Local outline and glyph IDs when all written positions and outlines can be established.
 */
export function measureOFDTextOutline(text: OFDSceneText): OFDSceneTextOutline | undefined {
  if (text.clips.length || text.italic || (text.weight ?? 400) !== 400 || text.charDirection !== 0
    || (text.readDirection ?? 0) !== 0 || text.ctm.some((value, index) => value !== (index === 0 || index === 3 ? 1 : 0))) return undefined;
  const paint = text.paint;
  if (paint.stroke !== "none" || paint.strokeShading || paint.fillPattern || paint.fillShading || paint.blendMode || paint.opacity !== 1
    || !/^(?:#[\da-f]{6}|rgba\(\d+,\d+,\d+,1\))$/iu.test(paint.fill)) return undefined;
  const face = text.font.data && faceOf(text.font.data);
  if (!face || !Number.isFinite(face.unitsPerEm) || face.unitsPerEm <= 0) return undefined;
  const scalarRuns = text.codes.map(code => Array.from(code.text));
  const count = scalarRuns.reduce((sum, run) => sum + run.length, 0);
  if (text.glyphTransforms.some(mapping => mapping.codeCount !== mapping.glyphs.length
    || mapping.codePosition < 0 || mapping.codePosition + mapping.codeCount > count)) return undefined;

  const lookup = glyphLookup(text), glyphIds: number[] = [];
  const scaleY = text.size / face.unitsPerEm, scaleX = scaleY * text.horizontalScale;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const [run, code] of text.codes.entries()) {
    const scalars = scalarRuns[run]!;
    if ([code.deltaX, code.deltaY].some(delta => delta !== undefined && delta.length !== Math.max(0, scalars.length - 1))) return undefined;
    let x = code.x, y = code.y;
    for (const [index, scalar] of scalars.entries()) {
      const id = lookup(glyphIds.length) ?? face.glyphForCodePoint(scalar.codePointAt(0)!).id;
      if (id <= 0 || id >= face.numGlyphs) return undefined;
      glyphIds.push(id);
      const path = face.getGlyph(id).path;
      if (path.commands.length > 0) {
        const bounds = path.bbox;
        if (![bounds.minX, bounds.minY, bounds.maxX, bounds.maxY].every(Number.isFinite)) return undefined;
        left = Math.min(left, x + bounds.minX * scaleX);
        right = Math.max(right, x + bounds.maxX * scaleX);
        top = Math.min(top, y - bounds.maxY * scaleY);
        bottom = Math.max(bottom, y - bounds.minY * scaleY);
      }
      x += code.deltaX?.[index] ?? 0;
      y += code.deltaY?.[index] ?? 0;
    }
  }
  if (![left, top, right, bottom].every(Number.isFinite) || !(right > left && bottom > top)) return undefined;
  return { bounds: { x: left, y: top, width: right - left, height: bottom - top }, glyphIds };
}

/**
 * Finds text drawings whose glyph ink leaves their Boundary. GB/T 33190 has a reader clip a drawing to its Boundary,
 * and WPS does, so ink outside it is not shown. Glyph extents come from the embedded font, including a synthetic
 * italic's slant, horizontal scale and the drawing's CTM. A frame lower than the font's natural line height is a
 * deliberate line clip, such as exact line spacing smaller than the text, and is only checked sideways. Drawings with
 * logical fonts, which have no glyph data, are skipped.
 * @param scene - Document read through the scene reader.
 * @param options - Tolerance.
 * @returns Every drawing with ink outside its frame, in page order.
 */
export function findOFDTextInkOverflows(
  scene: OFDSceneDocument,
  options: OFDTextInkOptions = {}
): OFDTextInkOverflow[] {
  const tolerance = options.tolerance ?? 0.05;
  const result: OFDTextInkOverflow[] = [];
  scene.pages.forEach((page, index) =>
    visit(page.graphics, graphic => {
      if (graphic.kind !== "text") {
        return;
      }
      const found = textOverflow(graphic, tolerance);
      if (found) {
        result.push({
          key: graphic.key ?? "",
          page: index,
          text: graphic.codes.map(code => code.text).join(""),
          overflow: found
        });
      }
    })
  );
  return result;
}

/**
 * Walks drawings, including those inside groups.
 * @param graphics - Drawings in paint order.
 * @param callback - Receives each drawing.
 */
function visit(
  graphics: readonly OFDSceneGraphic[],
  callback: (graphic: OFDSceneGraphic) => void
): void {
  for (const graphic of graphics) {
    callback(graphic);
    if (graphic.kind === "group") {
      visit(graphic.children, callback);
    }
  }
}

/**
 * Measures one drawing's ink against its frame.
 * @param text - Text drawing.
 * @param tolerance - Allowed excess in millimetres.
 * @returns Excess per edge, or undefined when the ink fits or cannot be measured.
 */
function textOverflow(
  text: OFDSceneText,
  tolerance: number
): OFDTextInkOverflow["overflow"] | undefined {
  const face = text.font.data && faceOf(text.font.data);
  if (!face) {
    return undefined;
  }

  const scale = text.size / face.unitsPerEm;
  const slant = text.italic && !face.italicAngle ? ofdSyntheticItalicSlant : 0;
  const glyphOf = glyphLookup(text);
  const ink = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  let scalar = 0;

  for (const code of text.codes) {
    let x = code.x;
    let y = code.y;
    Array.from(code.text).forEach((character, index) => {
      const id = glyphOf(scalar++);
      const glyph =
        id === undefined ? face.glyphForCodePoint(character.codePointAt(0)!) : face.getGlyph(id);
      const box = glyph.bbox;

      if (box && Number.isFinite(box.minX) && box.maxX > box.minX) {
        // Glyph corners in object space: font units up, scaled horizontally, skewed about the baseline.
        for (const [gx, gy] of [
          [box.minX, box.minY],
          [box.maxX, box.minY],
          [box.minX, box.maxY],
          [box.maxX, box.maxY]
        ] as const) {
          const px = x + (gx * text.horizontalScale + slant * gy) * scale;
          const py = y - gy * scale;
          const [tx, ty] = transform(text.ctm, px, py);
          ink.left = Math.min(ink.left, tx);
          ink.right = Math.max(ink.right, tx);
          ink.top = Math.min(ink.top, ty);
          ink.bottom = Math.max(ink.bottom, ty);
        }
      }

      x += code.deltaX?.[Math.min(index, code.deltaX.length - 1)] ?? 0;
      y += code.deltaY?.[Math.min(index, code.deltaY.length - 1)] ?? 0;
    });
  }
  if (!Number.isFinite(ink.left)) {
    return undefined;
  }

  const box: OFDBox = text.boundary;
  const natural = (face.ascent - face.descent) * scale;
  const vertical = box.height + tolerance >= natural;
  const excess = {
    left: -ink.left,
    right: ink.right - box.width,
    ...(vertical ? { top: -ink.top, bottom: ink.bottom - box.height } : {})
  };
  const over = Object.fromEntries(
    Object.entries(excess)
      .filter(([, value]) => value > tolerance)
      .map(([edge, value]) => [edge, Math.round(value * 100) / 100])
  );
  return Object.keys(over).length ? over : undefined;
}

/**
 * Resolves explicit glyph mappings, which address the drawing's scalar stream.
 * @param text - Text drawing.
 * @returns Glyph ID for a scalar index, or undefined to use the cmap.
 */
function glyphLookup(text: OFDSceneText): (scalar: number) => number | undefined {
  const map = new Map<number, number>();
  for (const mapping of text.glyphTransforms) {
    if (mapping.codeCount === mapping.glyphs.length) {
      mapping.glyphs.forEach((glyph, index) => map.set(mapping.codePosition + index, glyph));
    }
  }
  return scalar => map.get(scalar);
}

/**
 * Applies an affine matrix to a point.
 * @param matrix - `[a b c d e f]`.
 * @param x - Horizontal coordinate.
 * @param y - Vertical coordinate.
 * @returns The transformed point.
 */
function transform([a, b, c, d, e, f]: OFDMatrix, x: number, y: number): readonly [number, number] {
  return [a * x + c * y + e, b * x + d * y + f];
}

/**
 * Parses an embedded face once.
 * @param data - Font bytes.
 * @returns The face, or null when it is a collection or unreadable.
 */
function faceOf(data: Uint8Array): Font | null {
  if (!faces.has(data)) {
    let face: Font | FontCollection | null = null;
    try {
      face = create(data as unknown as Parameters<typeof create>[0]);
    } catch {
      face = null;
    }
    faces.set(data, face && !("fonts" in face) ? face : null);
  }
  return faces.get(data) ?? null;
}
