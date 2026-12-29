import type { MathDiagnostic } from "@quirekit/math";
import { parseMathLatex } from "@quirekit/math";
import { ommlFingerprint } from "./compare";
import { decodeFormula } from "./decode/decode";
import { childrenOf, tagOf } from "./decode/nodes";
import { encodeMathOmml } from "./encode/encode";
import { hasOwnFormatting } from "./merge/format";
import { mergeFormula } from "./merge/formula";
import type { OmmlElement, OmmlNode } from "./types";

/** Result of reading a Word formula for editing. */
export type DecodeOmmlResult =
  | { readonly ok: true; readonly latex: string }
  | { readonly ok: false; readonly diagnostic: MathDiagnostic };

/**
 * Reads any Word formula as LaTeX. Details LaTeX cannot show are left out of the source, so the caller keeps the
 * original and applies edits with {@link updateOmml}; content that cannot be edited becomes `\qkobject{…}`.
 * @param element - `m:oMath` or `m:oMathPara`.
 * @returns LaTeX, or the limit that the formula exceeds.
 */
export function decodeOmml(element: OmmlElement): DecodeOmmlResult {
  const latex = decodeFormula(element);
  const parsed = parseMathLatex(latex);
  return parsed.ok ? { ok: true, latex } : { ok: false, diagnostic: parsed.diagnostic };
}

/** Result of applying a LaTeX edit to a Word formula. */
export type UpdateOmmlResult =
  | {
    readonly ok: true;
    /** Merged formula. */
    readonly element: OmmlElement;
    /** Whether it holds anything that encoding the LaTeX alone would lose. */
    readonly detailed: boolean;
    /** Source constructs Word cannot represent. */
    readonly losses: readonly string[];
  }
  | { readonly ok: false; readonly diagnostic: MathDiagnostic };

/**
 * Applies edited LaTeX to a Word formula. Parts that read the same keep their original elements, edited structures keep
 * their settings, and new content continues the formatting around it.
 * @param base - Original `m:oMath` or `m:oMathPara`.
 * @param latex - Edited source.
 * @param options - `display` writes a display formula; default inline.
 * @returns Merged formula, or the parse diagnostic.
 */
export function updateOmml(base: OmmlElement, latex: string, options: { readonly display?: boolean } = {}): UpdateOmmlResult {
  const parsed = parseMathLatex(latex);
  if (!parsed.ok) return { ok: false, diagnostic: parsed.diagnostic };
  const encoded = encodeMathOmml(parsed.document, options.display === true, true);
  const { element, missingObject } = mergeFormula(base, encoded.element);
  return { ok: true, element, detailed: hasOmmlDetails(element, encoded.element), losses: [...encoded.losses, ...missingObject ? ["object"] : []] };
}

/**
 * Reports whether a formula holds anything that its LaTeX does not show.
 * @param element - Word formula.
 * @param encoded - Encoding of its LaTeX.
 * @returns Whether replacing it with the encoding would lose information.
 */
export function hasOmmlDetails(element: OmmlElement, encoded: OmmlElement): boolean {
  const own = "m:oMathPara" in element && childrenOf(element).some(item => tagOf(item) === "m:oMathParaPr" && childrenOf(item).length > 0);
  return own || hasFormatting([element]) || ommlFingerprint(element) !== ommlFingerprint(encoded);
}

/**
 * Searches for Word character formatting that a formula encoder would not write.
 * @param nodes - Formula nodes.
 * @param controls - Whether the formatting of control characters counts.
 * @returns Whether any was found.
 */
export function hasFormatting(nodes: readonly OmmlNode[], controls = true): boolean {
  return nodes.some((node) => {
    const tag = tagOf(node);
    if (tag === undefined || tag === "m:ctrlPr" && !controls) return false;
    return tag === "w:rPr" ? hasOwnFormatting(node as OmmlElement) : hasFormatting(childrenOf(node), controls);
  });
}
