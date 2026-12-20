import type { OFDTextCode } from "../../model/types";
import { sameSourceTextCode } from "../text/placement";
import type { OFDSourceObject, OFDSourceText } from "../types";
import { sameSourceBoundary } from "./boundary";
import { sameSourceMatrix } from "./matrix";
import type { SourceObjectChanges } from "./types";

/**
 * Removes every override that has returned to its original semantic value.
 * @param original - Original source metadata.
 * @param object - Current projected metadata.
 * @returns Only remaining field changes.
 */
export function netSourceOverrides(
  original: OFDSourceObject,
  object: OFDSourceObject
): SourceObjectChanges {
  const textCodes = new Map<number, OFDTextCode>();
  for (const [index, code] of object.text?.codes.entries() ?? []) {
    if (!sameSourceTextCode(original.text!.codes[index]!, code)) {
      textCodes.set(index, code);
    }
  }
  return {
    ...(sameSourceBoundary(original.boundary, object.boundary)
      ? {}
      : { boundary: object.boundary }),
    ...(sameSourceMatrix(original.ctm, object.ctm) ? {} : { ctm: object.ctm }),
    ...(sameGlyphs(original.text?.glyphs, object.text?.glyphs)
      ? {}
      : { glyphs: object.text!.glyphs! }),
    ...(original.text?.readDirection === object.text?.readDirection
      ? {}
      : { readDirection: object.text?.readDirection ?? 0 }),
    ...(textCodes.size ? { textCodes } : {})
  };
}

/**
 * @param text - Indexed run metadata.
 * @param angle - Optional explicit direction.
 * @returns Text with its lexical appearance evidence updated to match the saved drawing.
 */
export function withDirection(text: OFDSourceText, angle: number | undefined): OFDSourceText {
  if (angle === undefined || (text.readDirection ?? 0) === angle) {
    return text;
  }

  const [attributes, paint] = JSON.parse(text.appearance ?? "[[],[]]") as [
    [string, string][],
    unknown
  ];
  const attribute = attributes.find(item => item[0] === "ReadDirection");

  if (attribute) {
    attribute[1] = String(angle);
  } else {
    attributes.push(["ReadDirection", String(angle)]);
  }
  return { ...text, readDirection: angle, appearance: JSON.stringify([attributes, paint]) };
}

/**
 * Compares optional complete glyph evidence without allocating intermediate copies.
 * @param left - Earlier mapping or font-cmap mode.
 * @param right - Current mapping or font-cmap mode.
 * @returns Whether both mappings identify the same sequence.
 */
export function sameGlyphs(
  left: readonly number[] | undefined,
  right: readonly number[] | undefined
): boolean {
  return (
    left === right ||
    (!!left &&
      !!right &&
      left.length === right.length &&
      left.every((id, index) => id === right[index]))
  );
}
