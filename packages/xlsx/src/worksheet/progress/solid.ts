import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes } from "../../opc/shape";
import { child, children } from "../../opc/xml";
import { xlsxConditionalNamespace, xlsxConditionalOperands, xlsxDataBarExtension } from "../conditional/extensions";

/** @param bound - Potential x14 numeric threshold. @returns Its finite, uncalculated value. */
export function xlsxExtendedBarBound(bound: Element | undefined): number | undefined {
  const text = bound && child(bound, "f");
  if (bound?.namespaceURI !== xlsxConditionalNamespace || bound.localName !== "cfvo" || !hasKnownAttributes(bound, ["type"])
    || bound.getAttribute("type") !== "num" || children(bound).length !== 1 || text?.namespaceURI !== xlsxConditionalOperands) return;
  const literal = text.textContent?.trim() ?? "";
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(literal) && Number.isFinite(Number(literal)) ? Number(literal) : undefined;
}

/** @param rule - Standard fallback rule. @param sqref - Its target range. @param source - Indexed extended targets.
 * @returns Whether the paired extension uses the fixed solid progress semantics. */
export function hasXlsxSolidProgress(rule: Element, sqref: string, source: ReadonlyMap<string, Element>): boolean {
  const bar = xlsxDataBarExtension(rule, sqref, source);
  if (!bar) return false;
  if (!hasKnownAttributes(bar, ["minLength", "maxLength", "gradient", "negativeBarColorSameAsPositive", "axisPosition"])
    || bar.getAttribute("minLength") !== "0" || bar.getAttribute("maxLength") !== "100" || bar.getAttribute("gradient") !== "0"
    || bar.getAttribute("axisPosition") !== "none" || bar.getAttribute("negativeBarColorSameAsPositive") !== "1") return false;
  const parts = children(bar), [minimum, maximum, axis] = parts;
  return parts.length === 3 && axis?.namespaceURI === xlsxConditionalNamespace && axis.localName === "axisColor"
    && xlsxExtendedBarBound(minimum) === 0 && xlsxExtendedBarBound(maximum) === 1;
}
