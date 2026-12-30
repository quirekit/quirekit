import type { OFDCharacterGlyphTransform, OFDTextCode } from "../../model/types";
import { OFDSourceError } from "../../preservation/error";
import { sourceNumber } from "../../preservation/model/matrix";
import { decodeSourceText } from "../../preservation/text/codec";
import { parseSourceDeltas } from "../../preservation/text/placement";
import { ofdNamespace, sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import { sceneNumber } from "./helpers";

/**
 * Reads effective TextCode origins without assuming one character per glyph.
 * @param node - TextObject declaration.
 * @returns Position sequences interpreted with the accompanying glyph mappings.
 */
export function readSceneTextCodes(node: SourceElement): readonly OFDTextCode[] {
  let x: number | undefined;
  let y: number | undefined;
  const result = sourceChildren(node, "TextCode").map(code => {
    if (code.children.length) {
      throw new OFDSourceError("文字内容含嵌套结构。");
    }
    if (code.attributes.has("X")) {
      x = sourceNumber(code.attributes.get("X")!.value);
    }
    if (code.attributes.has("Y")) {
      y = sourceNumber(code.attributes.get("Y")!.value);
    }
    // The first TextCode must carry X and Y, yet some producers omit Y when the baseline is the object origin;
    // readers take the missing coordinate as 0.
    x ??= 0;
    y ??= 0;
    const deltaX = parseSourceDeltas(code.attributes.get("DeltaX")?.value);
    const deltaY = parseSourceDeltas(code.attributes.get("DeltaY")?.value);
    const text = decodeSourceText(code.text);

    if (Array.from(text).length > 100_000) {
      throw new OFDSourceError("单段文字超过预览上限。");
    }
    return Object.freeze({
      text,
      x,
      y,
      ...(deltaX === undefined ? {} : { deltaX }),
      ...(deltaY === undefined ? {} : { deltaY })
    });
  });

  if (!result.length) {
    throw new OFDSourceError("文字对象缺少定位内容。");
  }
  return Object.freeze(result);
}

/**
 * Reads character-to-glyph mappings while validating their value space.
 * A mapping counts CodePosition within the TextCode that follows it (GB/T 33190-2016 11.4); files whose mappings
 * only fit when counted across the whole object, or that trail every TextCode, keep that reading.
 * @param node - TextObject declaration.
 * @returns Non-overlapping mappings addressed in the object's scalar stream, in character order.
 */
export function readSceneGlyphTransforms(
  node: SourceElement
): readonly OFDCharacterGlyphTransform[] {
  const counts: number[] = [];
  const owners: number[] = [];
  // Each mapping addresses the following run. Count Unicode scalars once even
  // when a producer places each character in its own TextCode.
  const offsets: number[] = [0];
  const parsed = node.children.flatMap(child => {
    if (child.namespace !== ofdNamespace) {
      return [];
    }
    if (child.localName === "TextCode") {
      const length = Array.from(decodeSourceText(child.text)).length;
      offsets.push(offsets[counts.length]! + length);
      counts.push(length);
      return [];
    }
    if (child.localName !== "CGTransform") {
      return [];
    }

    owners.push(counts.length);
    return [readSceneGlyphTransform(child)];
  });
  const relative = parsed.every(
    (mapping, index) =>
      owners[index]! < counts.length &&
      mapping.codePosition + mapping.codeCount <= counts[owners[index]!]!
  );
  const transforms = parsed
    .map((mapping, index) =>
      relative
        ? Object.freeze({
            ...mapping,
            codePosition: offsets[owners[index]!]! + mapping.codePosition
          })
        : mapping
    )
    .sort((left, right) => left.codePosition - right.codePosition);

  for (let index = 1; index < transforms.length; index++) {
    const previous = transforms[index - 1]!;
    if (previous.codePosition + previous.codeCount > transforms[index]!.codePosition) {
      throw new OFDSourceError("字符与字形映射相互重叠。");
    }
  }
  return Object.freeze(transforms);
}

/**
 * Reads one mapping as written.
 * @param mapping - CGTransform declaration.
 * @returns Validated mapping with its literal CodePosition.
 */
function readSceneGlyphTransform(mapping: SourceElement): OFDCharacterGlyphTransform {
  const codePosition = sceneNumber(mapping, "CodePosition", -1);
  const codeCount = sceneNumber(mapping, "CodeCount", 1);
  const glyphCount = sceneNumber(mapping, "GlyphCount", 1);
  const glyphs = parseSourceDeltas(sourceChild(mapping, "Glyphs")?.text.trim()) ?? [];

  if (
    ![codePosition, codeCount, glyphCount].every(Number.isSafeInteger) ||
    codePosition < 0 ||
    codeCount < 1 ||
    glyphCount !== glyphs.length ||
    glyphCount < 1 ||
    glyphs.some(glyph => !Number.isSafeInteger(glyph) || glyph < 0)
  ) {
    throw new OFDSourceError("字符与字形映射无效。");
  }
  return Object.freeze({ codePosition, codeCount, glyphs: Object.freeze([...glyphs]) });
}
