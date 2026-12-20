import type { OFDTextCode } from "../../../model/types";

const defaults: Readonly<Record<string, string>> = Object.freeze({
  Stroke: "false",
  Fill: "true",
  Italic: "false",
  Weight: "400",
  HScale: "1",
  ReadDirection: "0",
  CharDirection: "0"
});

/**
 * @param value - Source millimetres.
 * @returns Precision retained by OFD writers using four decimals.
 */
export function ofdSignatureNumber(value: number): number {
  return Number(value.toFixed(4));
}

/**
 * Normalizes only standard lexical alternatives without changing the character stream.
 * @param codes - Parsed TextCodes.
 * @returns Canonical source positioning for comparison.
 */
export function ofdSignatureCodes(codes: readonly OFDTextCode[] | undefined): unknown {
  return codes?.map(code => [
    code.text,
    ofdSignatureNumber(code.x),
    ofdSignatureNumber(code.y),
    code.deltaX?.map(ofdSignatureNumber) ?? null,
    code.deltaY?.map(ofdSignatureNumber) ?? null
  ]);
}

/**
 * @param value - Parsed lexical attribute entries.
 * @param implicit - Defaults that apply to this drawing.
 * @returns Ordering-independent attributes, keeping every non-default paint choice.
 */
function attributes(
  value: readonly (readonly [string, string])[],
  implicit: Readonly<Record<string, string>> = {}
): unknown {
  return [...value]
    .filter(([key, item]) => implicit[key] !== item)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * @param evidence - Serialized parsed paint data.
 * @returns The same paint with attribute ordering and default omission normalized.
 */
export function ofdSignatureAppearance(evidence: string | undefined): unknown {
  if (!evidence) {
    return evidence;
  }

  type Paint = [string, string, [string, string][], string, Paint[]];
  /**
   * @param node - Parsed paint node.
   * @returns Paint with attributes in a stable order.
   */
  const paint = ([namespace, name, attrs, text, children]: Paint): unknown => [
    namespace,
    name,
    attributes(attrs),
    text,
    children.map(paint)
  ];

  try {
    const [attrs, children] = JSON.parse(evidence) as [[string, string][], Paint[]];
    return [
      attributes(attrs, attrs.some(([key]) => key === "DrawParam") ? {} : defaults),
      children.map(paint)
    ];
  } catch {
    return evidence;
  }
}
