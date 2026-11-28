import type { SealArtwork, SealDesign, SealGlyph, SealPrimitive } from "../types";
import { fontFor, sealDefaultStroke } from "./text";

/**
 * Lays out a square name stamp: the characters fill a grid read in columns from right to left, top to bottom, as
 * traditional name stamps are, with each character stretched to its cell.
 * @param design - Square design.
 * @returns Primitives in paint order.
 */
export function layoutSquare(design: SealDesign): SealArtwork {
  const { width, height, border } = design, gap = design.name.gap ?? 0.6;
  const primitives: SealPrimitive[] = [{ kind: "rect", cx: width / 2, cy: height / 2, rx: (width - border) / 2, ry: (height - border) / 2, width: border }];
  const characters = [...design.name.text.trim()];
  if (characters.length) {
    const rows = characters.length === 1 ? 1 : 2, columns = Math.ceil(characters.length / rows);
    const left = border + gap, top = border + gap, cellWidth = (width - 2 * left) / columns, cellHeight = (height - 2 * top) / rows;
    const size = design.name.size ?? cellHeight * 0.92, scaleX = design.name.scaleX ?? Math.min(1.6, cellWidth * 0.92 / size);
    characters.forEach((character, index) => {
      const column = columns - 1 - Math.floor(index / rows), row = index % rows;
      const glyph: SealGlyph = { kind: "glyph", text: character, x: left + (column + 0.5) * cellWidth, y: top + (row + 0.5) * cellHeight,
        rotate: 0, size, scaleX, font: fontFor(character, design.fonts), stroke: design.stroke ?? sealDefaultStroke };
      primitives.push(glyph);
    });
  }
  return Object.freeze({ width, height, color: design.color, primitives: Object.freeze(primitives) });
}
