import type { SealDesign, SealFonts, SealGlyph } from "../types";

/** Stroke added to glyph outlines by default, in millimetres; carved seal characters are heavier than screen fonts. */
export const sealDefaultStroke = 0.15;

/** Height of an Arial digit as a share of the font size, used to size seal codes by their printed height. */
export const latinDigitHeight = 0.716;
/** Advance of an Arial digit as a share of the font size. */
export const latinDigitAdvance = 0.556;

/**
 * @param character - One character. @returns Whether it is a Latin letter, digit or ASCII symbol, set in the Latin font.
 */
export function isLatin(character: string): boolean {
  return character.codePointAt(0)! < 0x2e80;
}

/**
 * @param character - One character. @param fonts - Seal fonts. @returns The font list that sets it.
 */
export function fontFor(character: string, fonts: SealFonts): string {
  return isLatin(character) ? fonts.latin : fonts.han;
}

/**
 * Sets one horizontal line of characters centred on a point.
 * @param text - Characters. @param cx - Centre x. @param cy - Centre y. @param size - Font size.
 * @param scaleX - Horizontal scale. @param design - Design, for its fonts and stroke.
 * @returns Glyphs from left to right.
 */
export function horizontalLine(text: string, cx: number, cy: number, size: number, scaleX: number, design: SealDesign): SealGlyph[] {
  const characters = [...text];
  // Latin characters advance about half an em; Chinese characters a full em.
  const advances = characters.map(character => size * scaleX * (isLatin(character) ? latinDigitAdvance : 1));
  const width = advances.reduce((sum, advance) => sum + advance, 0);
  let x = cx - width / 2;
  return characters.map((character, index) => {
    const glyph: SealGlyph = { kind: "glyph", text: character, x: x + advances[index]! / 2, y: cy, rotate: 0, size, scaleX,
      font: fontFor(character, design.fonts), stroke: design.stroke ?? sealDefaultStroke };
    x += advances[index]!;
    return glyph;
  });
}

/**
 * Narrows a line so it fits a width.
 * @param text - Characters. @param size - Font size. @param scaleX - Wanted scale. @param width - Available width.
 * @returns The scale that keeps the line within the width.
 */
export function fitScale(text: string, size: number, scaleX: number, width: number): number {
  const ems = [...text].reduce((sum, character) => sum + (isLatin(character) ? latinDigitAdvance : 1), 0);
  return ems ? Math.min(scaleX, width / (ems * size)) : scaleX;
}

/**
 * Points of a five-pointed star with one point upwards.
 * @param cx - Centre x. @param cy - Centre y. @param diameter - Diameter through the points.
 * @returns Ten vertices alternating outer and inner points.
 */
export function starPoints(cx: number, cy: number, diameter: number): (readonly [number, number])[] {
  // The inner radius of a regular star is the outer radius times sin 18° / sin 126°.
  const outer = diameter / 2, inner = outer * Math.sin(Math.PI / 10) / Math.sin(7 * Math.PI / 10);
  return Array.from({ length: 10 }, (_, index) => {
    const angle = -Math.PI / 2 + index * Math.PI / 5, radius = index % 2 ? inner : outer;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)] as const;
  });
}
