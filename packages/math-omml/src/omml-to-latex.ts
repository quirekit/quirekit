import { ommlFingerprint } from "./compare";
import { decodeFormula } from "./decode/decode";
import { latexToOmml } from "./latex";
import type { OmmlElement } from "./types";
import { hasFormatting } from "./update";

/** Result of strictly converting OMML to LaTeX. */
export type OmmlToLatexResult =
  | { readonly ok: true; readonly latex: string }
  | { readonly ok: false; readonly reason: string };

/**
 * Converts a Word formula to LaTeX only when the LaTeX alone rebuilds the same formula. Callers that keep the original
 * formula use `decodeOmml` and `updateOmml` instead, which accept every formula.
 * @param element - `m:oMath` or `m:oMathPara`.
 * @returns LaTeX, or a user-facing reason why LaTeX alone is not enough.
 */
export function ommlToLatex(element: OmmlElement): OmmlToLatexResult {
  if (hasFormatting([element], false)) return { ok: false, reason: "公式文字带有 Word 字符格式（如颜色、字号或加粗）" };
  const latex = decodeFormula(element);
  if (latex.includes("\\qkobject{")) return { ok: false, reason: "公式中含有图片等无法用 LaTeX 表达的内容" };
  const encoded = latexToOmml(latex, { display: "m:oMathPara" in element });
  if (!encoded.ok) return { ok: false, reason: "公式过长或嵌套过深" };
  if (encoded.losses.length > 0 || ommlFingerprint(encoded.element) !== ommlFingerprint(element)) {
    return { ok: false, reason: "公式含有 LaTeX 无法表达的 Word 设置" };
  }
  return { ok: true, latex };
}
