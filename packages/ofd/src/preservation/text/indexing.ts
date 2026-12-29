import { sourceTextRectangleClip } from "./rectangular-clip";
import { OFDSourceError } from "../error";
import { sourceNumber } from "../model/matrix";
import { sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { OFDSourceText } from "../types";
import { decodeSourceText } from "./codec";
import { copySourceTextCode, parseSourceDeltas } from "./placement";
import { readSourceGlyphs } from "./glyphs";

/**
 * Reads positioned text while keeping unsupported text structures source-preserved.
 * @param node - Original TextObject.
 * @param restrictions - Document-level mutation restrictions.
 * @returns Frozen metadata and explicit text replacement capability.
 */
export function indexSourceText(
  node: SourceElement,
  restrictions: readonly string[]
): OFDSourceText {
  const blocked = [...restrictions];
  const fontId = node.attributes.get("Font")?.value;
  const sizeValue = Number(node.attributes.get("Size")?.value);
  const size = Number.isFinite(sizeValue) && sizeValue > 0 ? sizeValue : undefined;

  if (!fontId || size === undefined) {
    blocked.push("Text requires a font reference and positive size.");
  }

  let x: number | undefined;
  let y: number | undefined;
  let codes: OFDSourceText["codes"] = [];
  let glyphs: readonly number[] | undefined;
  let originOnly = false;

  try {
    const children = sourceChildren(node, "TextCode");
    if (!children.length) {
      throw new OFDSourceError("TextObject has no TextCode.");
    }

    codes = children.map(child => {
      if (child.children.length) {
        throw new OFDSourceError("TextCode requires direct character data.");
      }

      const rawX = child.attributes.get("X")?.value;
      const rawY = child.attributes.get("Y")?.value;

      if (rawX !== undefined) {
        x = sourceNumber(rawX);
      }
      if (rawY !== undefined) {
        y = sourceNumber(rawY);
      }
      if (x === undefined || y === undefined) {
        throw new OFDSourceError("First TextCode requires X and Y.");
      }

      const deltaX = parseSourceDeltas(child.attributes.get("DeltaX")?.value);
      const deltaY = parseSourceDeltas(child.attributes.get("DeltaY")?.value);
      return copySourceTextCode({
        text: decodeSourceText(child.text),
        x,
        y,
        ...(deltaX === undefined ? {} : { deltaX }),
        ...(deltaY === undefined ? {} : { deltaY })
      });
    });
    const mapping = readSourceGlyphs(
      node,
      codes.map(code => Array.from(code.text).length)
    );
    if (mapping === "partial") {
      originOnly = blocked.length === 0;
      blocked.push("Partial CGTransform mappings require a dedicated glyph editor.");
    } else {
      glyphs = mapping;
    }
  } catch (error) {
    blocked.push(error instanceof Error ? error.message : "Unsupported TextCode structure.");
  }

  const clip = sourceTextRectangleClip(node);
  const readDirection = Number(node.attributes.get("ReadDirection")?.value ?? 0);
  const charDirection = Number(node.attributes.get("CharDirection")?.value ?? 0);
  const appearance = JSON.stringify([
    [...node.attributes]
      .filter(([name]) => !["ID", "Boundary", "Size", "CTM"].includes(name))
      .map(([name, attribute]) => [name, attribute.value]),
    node.children
      .filter(child => !["TextCode", "CGTransform", "Actions"].includes(child.localName))
      .map(paintEvidence)
  ]);
  return Object.freeze({
    appearance,
    ...(clip ? { reflowClip: clip.box } : {}),
    fontId,
    size,
    codes: Object.freeze(codes),
    editable: blocked.length === 0,
    ...(originOnly ? { originOnly: true } : {}),
    ...(readDirection ? { readDirection } : {}),
    ...(charDirection ? { charDirection } : {}),
    ...(glyphs ? { glyphs } : {}),
    restrictions: Object.freeze(blocked)
  });
}

/**
 * Captures paint structure without source intervals or parent cycles.
 * @param node - Retained paint child.
 * @returns Plain immutable-signature input.
 */
function paintEvidence(node: SourceElement): unknown {
  return [
    node.namespace,
    node.localName,
    [...node.attributes].map(([name, value]) => [name, value.value]),
    node.text,
    node.children.map(paintEvidence)
  ];
}
