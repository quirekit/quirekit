import type { OFDSceneText } from "../types";
import type { OFDCharacterGlyphTransform } from "../../model/types";
import { ofdTextCodeAdvancesNaturally } from "../../text/natural-advance";
import type { PositionedOFDGlyph } from "./types";

/**
 * Converts the selected glyph's horizontal advance to object-local millimetres.
 * @param text - Drawing size and horizontal scale, before its CTM.
 * @param width - Glyph advance in font units, independent of its ink bounds.
 * @param unitsPerEm - Font units per em in the drawing face.
 * @returns The step used for compatibility rendering and the final caret edge.
 */
export function ofdGlyphAdvance(
  text: Pick<OFDSceneText, "size" | "horizontalScale">,
  width: number,
  unitsPerEm: number
): number {
  return (width / unitsPerEm) * text.size * text.horizontalScale;
}

/**
 * @param text - Character or source cluster without available physical metrics.
 * @param size - Font size in local page units.
 * @returns Natural advance used by the headless renderer when a host cannot measure the text.
 */
export function ofdUnmeasuredAdvance(text: string, size: number): number {
  const wide = (text.codePointAt(0) ?? 0) > 0xffff || /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/u.test(text);
  return (wide ? 1 : 0.5) * size;
}

/**
 * Applies character-to-glyph mappings before interpreting per-glyph displacements.
 * @param text - Resolved text object.
 * @param advance - Natural advance of a glyph, for TextCodes that position nothing themselves; without it they do not advance.
 * @returns Local baseline positions in original paint order.
 */
export function positionOFDGlyphs(
  text: OFDSceneText,
  advance?: (glyph: { readonly text: string; readonly glyphId?: number }) => number
): readonly PositionedOFDGlyph[] {
  // One-to-one mappings address the object's scalar stream and may span several positioned TextCodes.
  const mappings = new Map<number, OFDCharacterGlyphTransform>();

  for (const mapping of text.glyphTransforms) {
    if (!Number.isSafeInteger(mapping.codePosition) || mapping.codePosition < 0 ||
        !Number.isSafeInteger(mapping.codeCount) || mapping.codeCount < 1 || !mapping.glyphs.length) {
      throw new Error("字符与字形映射无效。");
    }
    if (mappings.has(mapping.codePosition)) throw new Error("字符与字形映射相互重叠。");
    if (mapping.codeCount !== mapping.glyphs.length) {
      mappings.set(mapping.codePosition, mapping);
      continue;
    }
    mapping.glyphs.forEach((glyph, index) => {
      const position = mapping.codePosition + index;
      if (mappings.has(position)) throw new Error("字符与字形映射相互重叠。");
      mappings.set(position, { codePosition: position, codeCount: 1, glyphs: [glyph] });
    });
  }

  const used = new Set<number>();
  const result: PositionedOFDGlyph[] = [];
  let sourceOffset = 0;

  for (const code of text.codes) {
    const characters = Array.from(code.text);
    const glyphs: Omit<PositionedOFDGlyph, "x" | "y">[] = [];

    for (let index = 0; index < characters.length; ) {
      const position = sourceOffset + index;
      const mapping = mappings.get(position);
      if (mapping) {
        if (index + mapping.codeCount > characters.length) {
          throw new Error("跨文字段的字形映射需要扩展预览能力。");
        }

        const cluster = characters.slice(index, index + mapping.codeCount).join("");

        for (const glyphId of mapping.glyphs) {
          glyphs.push({ text: cluster, glyphId, sourceIndex: position });
        }

        used.add(position);
        index += mapping.codeCount;
      } else {
        glyphs.push({ text: characters[index++]!, sourceIndex: position });
      }
    }
    for (const delta of [code.deltaX, code.deltaY]) {
      if (delta?.some(value => !Number.isFinite(value))) {
        throw new Error("文字位移必须为有限数值。");
      }
    }

    let x = code.x;
    let y = code.y;
    const natural = advance && ofdTextCodeAdvancesNaturally(code);
    // External short queues retain their final step; each TextCode starts a separate local queue.
    for (const [index, glyph] of glyphs.entries()) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error("文字位置必须为有限数值。");
      result.push(Object.freeze({ ...glyph, x, y }));
      x += natural ? advance(glyph) : (code.deltaX?.[Math.min(index, code.deltaX.length - 1)] ?? 0);
      y += code.deltaY?.[Math.min(index, code.deltaY.length - 1)] ?? 0;
    }

    sourceOffset += characters.length;
  }
  if (used.size !== mappings.size) {
    throw new Error("字形映射超出文字范围。");
  }
  return Object.freeze(result);
}
