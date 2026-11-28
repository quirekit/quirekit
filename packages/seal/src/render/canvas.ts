import type { SealArtwork } from "../types";
import { encodeSealPng } from "./png";

/** Result of rasterising a seal. */
export interface SealRaster {
  /** Two-colour indexed PNG. */
  readonly png: Uint8Array;
  /** Width in pixels. */
  readonly width: number;
  /** Height in pixels. */
  readonly height: number;
  /** Font lists none of whose families the browser could use; the text was drawn in a fallback font. */
  readonly missingFonts: readonly string[];
}

/** Options of rasterisation. */
export interface SealRasterOptions {
  /** Resolution in dots per inch; 600 by default (DB4403/T 383.6 7.3). */
  readonly dpi?: number;
  /** Document whose fonts and canvas are used; the global document by default. */
  readonly document?: Document;
}

/**
 * Paints laid-out artwork on a canvas context whose unit is the millimetre.
 * @param context - Canvas context, already scaled to millimetres. @param artwork - Laid-out seal.
 */
export function paintSealArtwork(context: CanvasRenderingContext2D, artwork: SealArtwork): void {
  context.fillStyle = context.strokeStyle = artwork.color;
  context.textAlign = "center"; context.textBaseline = "middle";
  for (const primitive of artwork.primitives) {
    context.save();
    if (primitive.kind === "glyph") {
      context.translate(primitive.x, primitive.y); context.rotate(primitive.rotate * Math.PI / 180); context.scale(primitive.scaleX, 1);
      context.font = `${primitive.size}px ${primitive.font}`;
      context.fillText(primitive.text, 0, 0);
      if (primitive.stroke > 0) { context.lineWidth = primitive.stroke / primitive.scaleX; context.lineJoin = "round"; context.strokeText(primitive.text, 0, 0); }
    } else if (primitive.kind === "polygon") {
      context.beginPath();
      for (const [x, y] of primitive.points) context.lineTo(x, y);
      context.closePath(); context.fill();
    } else {
      context.lineWidth = primitive.width;
      context.beginPath();
      if (primitive.kind === "ellipse") context.ellipse(primitive.cx, primitive.cy, primitive.rx, primitive.ry, 0, 0, 2 * Math.PI);
      else context.rect(primitive.cx - primitive.rx, primitive.cy - primitive.ry, primitive.rx * 2, primitive.ry * 2);
      context.stroke();
    }
    context.restore();
  }
}

/**
 * Tells whether any family of a CSS font list is available, by comparing its text width with generic fallbacks.
 * @param context - Canvas context. @param list - CSS font-family list.
 * @returns Whether a listed, non-generic family draws the sample text.
 */
export function sealFontAvailable(context: CanvasRenderingContext2D, list: string): boolean {
  const families = list.split(",").map(item => item.trim()).filter(item => !/^(serif|sans-serif|monospace|cursive|fantasy|system-ui)$/u.test(item));
  const sample = "印章国Ab90";
  return families.some(family => ["monospace", "serif"].some(generic => {
    context.font = `40px ${generic}`; const fallback = context.measureText(sample).width;
    context.font = `40px ${family}, ${generic}`;
    return context.measureText(sample).width !== fallback;
  }));
}

/**
 * Rasterises laid-out artwork as a two-colour indexed PNG: pixels at least half covered by ink become ink, all others
 * transparent, as electronic seal images are stored.
 * @param artwork - Laid-out seal. @param options - Resolution and document.
 * @returns PNG and the font lists that were missing.
 */
export async function rasterizeSealArtwork(artwork: SealArtwork, options: SealRasterOptions = {}): Promise<SealRaster> {
  const dpi = options.dpi ?? 600, doc = options.document ?? document, scale = dpi / 25.4;
  const width = Math.round(artwork.width * scale), height = Math.round(artwork.height * scale);
  const canvas = doc.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("浏览器无法创建画布，不能生成印章图片。");
  const fonts = [...new Set(artwork.primitives.flatMap(primitive => primitive.kind === "glyph" ? [primitive.font] : []))];
  const missingFonts = fonts.filter(list => !sealFontAvailable(context, list));
  context.scale(scale, scale);
  paintSealArtwork(context, artwork);
  const data = context.getImageData(0, 0, width, height).data, pixels = new Uint8Array(width * height);
  for (let index = 0; index < pixels.length; index++) pixels[index] = data[index * 4 + 3]! >= 128 ? 1 : 0;
  return { png: await encodeSealPng({ width, height, pixels, ink: inkBytes(context, artwork.color), dpi }), width, height, missingFonts };
}

/** @param context - Canvas context. @param color - CSS colour. @returns Its red, green and blue bytes. */
function inkBytes(context: CanvasRenderingContext2D, color: string): [number, number, number] {
  context.save(); context.setTransform(1, 0, 0, 1, 0, 0); context.globalCompositeOperation = "copy";
  context.fillStyle = color; context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  context.restore();
  return [red!, green!, blue!];
}
