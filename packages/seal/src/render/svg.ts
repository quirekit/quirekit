import type { SealArtwork, SealPrimitive } from "../types";

/**
 * @param value - Number in millimetres. @returns The number rounded to a thousandth of a millimetre for output.
 */
function n(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

/** @param text - Text. @returns Text safe inside XML content and attributes. */
function escape(text: string): string {
  return text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;").replace(/"/gu, "&quot;");
}

/**
 * @param primitive - One primitive. @returns Its SVG element.
 */
function element(primitive: SealPrimitive): string {
  switch (primitive.kind) {
    case "ellipse":
      return `<ellipse cx="${n(primitive.cx)}" cy="${n(primitive.cy)}" rx="${n(primitive.rx)}" ry="${n(primitive.ry)}" fill="none" stroke-width="${n(primitive.width)}"/>`;
    case "rect":
      return `<rect x="${n(primitive.cx - primitive.rx)}" y="${n(primitive.cy - primitive.ry)}" width="${n(primitive.rx * 2)}" height="${n(primitive.ry * 2)}" fill="none" stroke-width="${n(primitive.width)}"/>`;
    case "polygon":
      return `<polygon points="${primitive.points.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}" stroke="none"/>`;
    case "glyph":
      return `<text transform="translate(${n(primitive.x)} ${n(primitive.y)}) rotate(${n(primitive.rotate)}) scale(${n(primitive.scaleX)} 1)" `
        + `font-family="${escape(primitive.font)}" font-size="${n(primitive.size)}" `
        + (primitive.stroke > 0 ? `stroke-width="${n(primitive.stroke / primitive.scaleX)}" stroke-linejoin="round"` : 'stroke="none"')
        + `>${escape(primitive.text)}</text>`;
  }
}

/**
 * Writes laid-out seal artwork as a standalone SVG document whose user unit is the millimetre. Text stays text, so
 * the reader's fonts draw it; a renderer that must not depend on fonts rasterises with the browser entry instead.
 * @param artwork - Laid-out seal.
 * @returns SVG source.
 */
export function sealArtworkToSvg(artwork: SealArtwork): string {
  const body = artwork.primitives.map(element).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(artwork.width)}mm" height="${n(artwork.height)}mm" viewBox="0 0 ${n(artwork.width)} ${n(artwork.height)}">`
    + `<g fill="${escape(artwork.color)}" stroke="${escape(artwork.color)}" text-anchor="middle" dominant-baseline="central">${body}</g></svg>`;
}
