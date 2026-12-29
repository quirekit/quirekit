import type { OFDBox, OFDMatrix } from "../model/types";
import { ofdSyntheticItalicSlant } from "../text/emphasis";
import { ofdTextCodeAdvancesNaturally } from "../text/natural-advance";
import type { OFDSceneDocument, OFDSceneGraphic, OFDSceneText } from "./types";
import { faceOf, glyphLookup } from "./text/outline";
import { ofdGlyphAdvance } from "./text/position";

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
    const byWidth = ofdTextCodeAdvancesNaturally(code);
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

      x += byWidth
        ? ofdGlyphAdvance(text, glyph.advanceWidth, face.unitsPerEm)
        : code.deltaX?.[Math.min(index, code.deltaX.length - 1)] ?? 0;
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
 * Applies an affine matrix to a point.
 * @param matrix - `[a b c d e f]`.
 * @param x - Horizontal coordinate.
 * @param y - Vertical coordinate.
 * @returns The transformed point.
 */
function transform([a, b, c, d, e, f]: OFDMatrix, x: number, y: number): readonly [number, number] {
  return [a * x + c * y + e, b * x + d * y + f];
}
