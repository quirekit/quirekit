import { create, type Font, type FontCollection } from "fontkit";
import type { OFDBox } from "../../model/types";
import { ofdTextCodeAdvancesNaturally } from "../../text/natural-advance";
import type { OFDSceneText, OFDSceneTextOutline } from "../types";
import { ofdGlyphAdvance } from "./position";

const faces = new WeakMap<Uint8Array, Font | null>();

/**
 * Table 46 leaves both coordinates fixed when neither displacement is given.
 * Compatibility readers advance horizontally instead. Only the steps between
 * glyphs need proof of equivalence, never the final insertion edge.
 * @param text - Drawing including the original glyph mappings and embedded program.
 * @returns Whether the two readings differ or cannot be proven identical.
 */
export function hasAmbiguousOFDTextAdvances(text: OFDSceneText): boolean {
  if (!text.codes.some(ofdTextCodeAdvancesNaturally)) return false;
  const face = text.font.data && faceOf(text.font.data);
  if (!face || !(face.unitsPerEm > 0) || text.glyphTransforms.some(map => map.codeCount !== map.glyphs.length)) return true;
  const lookup = glyphLookup(text);
  let offset = 0;
  try {
    for (const code of text.codes) {
      const scalars = Array.from(code.text);
      if (ofdTextCodeAdvancesNaturally(code)) {
        for (let i = 0; i + 1 < scalars.length; i++) {
          const id = lookup(offset + i) ?? face.glyphForCodePoint(scalars[i]!.codePointAt(0)!).id;
          if (id <= 0 || id >= face.numGlyphs || face.getGlyph(id).advanceWidth !== 0) return true;
        }
      }
      offset += scalars.length;
    }
    return false;
  } catch {
    // A retained stamp may contain an outline-only face without a usable cmap or metrics.
    return true;
  }
}

/**
 * Measures solid glyph outline extrema. Archive mode applies the full affine transform to the curves.
 * Archive callers preserve the exact frame and separately verify paint for stroked glyphs.
 * @param text - One fixed-layout text object from the scene reader.
 * @param mode - Base modes include whitespace and measure before synthetic emphasis. With require-visible
 * every nonempty glyph must also have a proven extremum inside the frame. The returned bounds are uncut.
 * @returns Local outline and glyph IDs. Archive mode requires unambiguous glyph origins.
 */
export function measureOFDTextOutline(text: OFDSceneText, mode?: "base" | "require-visible" | "archive"): OFDSceneTextOutline | undefined {
  const [a, b, c, d, tx, ty] = text.ctm;
  const affine = a !== 1 || b !== 0 || c !== 0 || d !== 1 || tx !== 0 || ty !== 0;
  if (affine && (mode !== "archive" || !text.ctm.every(Number.isFinite) || Math.abs(a * d - b * c) < 1e-12)) return undefined;
  // The archive inspects the clip independently and retains the uncut outline in its original frame.
  if ((text.clips.length && mode !== "archive") || (mode === undefined && (text.italic || (text.weight ?? 400) !== 400)) || text.charDirection !== 0
    || (text.readDirection ?? 0) !== 0) return undefined;
  const paint = text.paint;
  if (paint.stroke !== "none" && (mode !== "archive" || !Number.isFinite(paint.lineWidth) || paint.lineWidth <= 0)) return undefined;
  if (paint.strokeShading || paint.fillPattern || paint.fillShading || paint.fillMesh || paint.strokeMesh || paint.blendMode
    || !(paint.opacity > 0 && paint.opacity <= 1) || (mode !== "archive" && paint.opacity !== 1)
    || !/^(?:#[\da-f]{6}|rgba\(\d+,\d+,\d+,1\))$/iu.test(paint.fill)) return undefined;
  const face = text.font.data && faceOf(text.font.data);
  if (!face || !Number.isFinite(face.unitsPerEm) || face.unitsPerEm <= 0) return undefined;
  if (mode === "archive" && hasAmbiguousOFDTextAdvances(text)) return undefined;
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
    const natural = ofdTextCodeAdvancesNaturally(code);
    let x = code.x, y = code.y;
    for (const [index, scalar] of scalars.entries()) {
      const id = lookup(glyphIds.length) ?? face.glyphForCodePoint(scalar.codePointAt(0)!).id;
      if (id <= 0 || id >= face.numGlyphs) return undefined;
      glyphIds.push(id);
      const glyph = face.getGlyph(id), path = glyph.path;
      if (path.commands.length > 0) {
        // Transform the curve itself. Rotating its axis-aligned bounding box would enlarge
        // the result and could hide a pre-existing cut at a watermark's edge.
        const curve = affine ? path.transform(a * scaleX, b * scaleX, -c * scaleY, -d * scaleY,
          a * x + c * y + tx, b * x + d * y + ty) : path;
        const bounds = curve.bbox;
        if (![bounds.minX, bounds.minY, bounds.maxX, bounds.maxY].every(Number.isFinite)) return undefined;
        const x0 = affine ? bounds.minX : x + bounds.minX * scaleX, x1 = affine ? bounds.maxX : x + bounds.maxX * scaleX;
        const y0 = affine ? bounds.minY : y - bounds.maxY * scaleY, y1 = affine ? bounds.maxY : y - bounds.minY * scaleY;
        if ((mode === "require-visible" || mode === "archive") && !visibleExtremum(text.boundary, x0, y0, x1, y1)) {
          // A narrow frame may cut both extrema of a glyph such as Y. Only on-curve
          // endpoints prove an intersection here. A Bézier control point cannot do so.
          if (mode !== "archive" || !curve.commands.some(({ args, command }) => {
            if (command === "closePath" || command === "moveTo") return false;
            const px = args.at(-2)!, py = args.at(-1)!;
            const localX = affine ? px : x + px * scaleX, localY = affine ? py : y - py * scaleY;
            return localX > 0 && localX < text.boundary.width && localY > 0 && localY < text.boundary.height;
          })) return undefined;
        }
        left = Math.min(left, x0);
        right = Math.max(right, x1);
        top = Math.min(top, y0);
        bottom = Math.max(bottom, y1);
      }
      x += natural && index + 1 < scalars.length
        ? ofdGlyphAdvance(text, glyph.advanceWidth, face.unitsPerEm)
        : code.deltaX?.[index] ?? 0;
      y += code.deltaY?.[index] ?? 0;
    }
  }
  // There is no tight ink rectangle for an empty or whitespace-only run. Keep the original advance and frame.
  if (mode && left === Infinity && text.codes.every(code => !code.text.trim())) {
    return { bounds: { x: 0, y: 0, width: 0, height: 0 }, glyphIds };
  }
  if (![left, top, right, bottom].every(Number.isFinite) || !(right > left && bottom > top)) return undefined;
  return { bounds: { x: left, y: top, width: right - left, height: bottom - top }, glyphIds };
}

/**
 * Whole containment along one axis places both extrema of the other axis within that strip.
 * For a glyph cut on both axes even an overlapping bounding box could contain no ink.
 * @param frame - Object boundary, measured from its local origin.
 * @param x0 - Left outline extremum.
 * @param y0 - Top outline extremum.
 * @param x1 - Right outline extremum.
 * @param y1 - Bottom outline extremum.
 * @returns Whether the frame contains the outline or at least one uncut extremum.
 */
function visibleExtremum(frame: OFDBox, x0: number, y0: number, x1: number, y1: number): boolean {
  const insideX = x0 >= 0 && x1 <= frame.width, insideY = y0 >= 0 && y1 <= frame.height;
  return (insideX && insideY)
    || (insideX && ((y0 > 0 && y0 < frame.height) || (y1 > 0 && y1 < frame.height)))
    || (insideY && ((x0 > 0 && x0 < frame.width) || (x1 > 0 && x1 < frame.width)));
}

/**
 * Resolves explicit glyph mappings, which address the drawing's scalar stream.
 * @param text - Text drawing.
 * @returns Glyph ID for a scalar index, or undefined to use the cmap.
 */
export function glyphLookup(text: OFDSceneText): (scalar: number) => number | undefined {
  const map = new Map<number, number>();
  for (const mapping of text.glyphTransforms) {
    if (mapping.codeCount === mapping.glyphs.length) {
      mapping.glyphs.forEach((glyph, index) => map.set(mapping.codePosition + index, glyph));
    }
  }
  return scalar => map.get(scalar);
}

/**
 * Parses an embedded face once.
 * @param data - Font bytes.
 * @returns The face, or null when it is a collection or unreadable.
 */
export function faceOf(data: Uint8Array): Font | null {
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
