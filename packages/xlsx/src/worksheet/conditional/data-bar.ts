import type { Element } from "@xmldom/xmldom";
import type { WorkbookConditionalBarBound, WorkbookConditionalDataBar } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, spreadNs } from "../../opc/xml";
import type { styleColorReader } from "../../styles/color";
import { xlsxConditionalNamespace, xlsxConditionalOperands, xlsxDataBarExtension } from "./extensions";
import { pairedXlsxThreshold, readXlsxConditionalFlag as flag, readXlsxNumericThreshold } from "./threshold";

/** @param node - Native threshold. @param first - Whether this is the lower endpoint. @param extended - Use the extended threshold grammar.
 * @returns Typed data bar threshold without resolving it into the current cell values. */
function readBound(node: Element | undefined, first: boolean, extended: boolean): WorkbookConditionalBarBound {
  const namespace = extended ? xlsxConditionalNamespace : spreadNs;
  if (node?.namespaceURI !== namespace || node.localName !== "cfvo" || !hasKnownAttributes(node, extended ? ["type"] : ["type", "val"])
    || !hasKnownChildren(node, extended ? ["f"] : [], namespace, { f: xlsxConditionalOperands })) throw new Error("Unsupported data bar threshold.");
  const type = node.getAttribute("type");
  const expression = extended ? child(node, "f") : undefined;
  if (expression && (children(node).length !== 1 || !hasKnownAttributes(expression, []) || !hasKnownChildren(expression, []))) {
    throw new Error("Unsupported bar operand.");
  }
  if (!expression && type === (first ? "min" : "max")) return { type: "extreme" };
  if (!expression && extended && type === (first ? "autoMin" : "autoMax")) return { type: "automatic" };
  const text = (extended ? expression?.textContent : node.getAttribute("val"))?.trim() ?? "";
  const bound = readXlsxNumericThreshold(type, text);
  if (!bound) throw new Error("Unsupported data bar threshold value.");
  return bound;
}

/** @param node - Color to resolve from the original theme. @param resolve - Sheet palette. @returns An opaque color. */
function barColor(node: Element, resolve: ReturnType<typeof styleColorReader>): string {
  if (!hasKnownAttributes(node, ["rgb", "theme", "indexed", "tint"]) || !hasKnownChildren(node, [])) throw new Error("Unsupported data bar color.");
  const color = resolve(node);
  if (!color) throw new Error("Invalid data bar color.");
  return color;
}

/** @param node - Bar settings. @param key - Minimum or maximum length. @param fallback - SpreadsheetML default percentage.
 * @returns The numeric length, or an invalid number rejected by the canonical rule. */
function length(node: Element, key: "minLength" | "maxLength", fallback: number): number {
  const text = node.getAttribute(key);
  return !node.hasAttribute(key) ? fallback : /^\d+$/u.test(text ?? "") ? Number(text) : NaN;
}

/** @param rule - Base data bar rule. @param sqref - Paired application ranges. @param extensions - Indexed x14 groups.
 * @param resolve - Workbook palette. @returns Editable bar when every formatting field can be preserved. */
export function readXlsxConditionalBar(rule: Element, sqref: string, extensions: ReadonlyMap<string, Element>,
  resolve: ReturnType<typeof styleColorReader>): WorkbookConditionalDataBar | undefined {
  if (!hasKnownAttributes(rule, ["type", "priority", "stopIfTrue"]) || !hasKnownChildren(rule, ["dataBar", "extLst"])) return;
  const base = child(rule, "dataBar");
  if (!base || !hasKnownAttributes(base, ["minLength", "maxLength", "showValue"])) return;
  const [lower, upper, ink, extra] = children(base);
  if (extra || ink?.namespaceURI !== spreadNs || ink.localName !== "color") return;
  const baseMinimum = readBound(lower, true, false), baseMaximum = readBound(upper, false, false);
  const color = barColor(ink, resolve);
  const showValue = flag(base, "showValue", true);
  const baseLength = { minLength: length(base, "minLength", 10), maxLength: length(base, "maxLength", 90) };
  if (!child(rule, "extLst")) {
    return { kind: "dataBar", minimum: baseMinimum, maximum: baseMaximum, color, gradient: true, showValue, axis: "none", ...baseLength };
  }
  const enhanced = xlsxDataBarExtension(rule, sqref, extensions);
  if (!enhanced || !hasKnownAttributes(enhanced, ["minLength", "maxLength", "gradient", "showValue", "axisPosition", "border", "direction",
    "negativeBarColorSameAsPositive", "negativeBarBorderColorSameAsPositive"]) || flag(enhanced, "border", false)) return;
  const direction = enhanced.getAttribute("direction") || "context";
  const axis = enhanced.getAttribute("axisPosition") || "automatic";
  if ((direction !== "context" && direction !== "leftToRight") || (axis !== "automatic" && axis !== "middle" && axis !== "none")) return;
  const [first, last, ...colors] = children(enhanced);
  if (new Set(colors.map(node => node.localName)).size !== colors.length
    || colors.some(node => node.namespaceURI !== xlsxConditionalNamespace || !["fillColor", "negativeFillColor", "axisColor"].includes(node.localName ?? ""))) return;
  const fill = child(enhanced, "fillColor"), negative = child(enhanced, "negativeFillColor"), axisInk = child(enhanced, "axisColor");
  const sameNegative = flag(enhanced, "negativeBarColorSameAsPositive", !negative);
  if (sameNegative && negative) return;
  return { kind: "dataBar", minimum: pairedXlsxThreshold(baseMinimum, readBound(first, true, true)),
    maximum: pairedXlsxThreshold(baseMaximum, readBound(last, false, true)), color: fill ? barColor(fill, resolve) : color,
    ...(negative && { negativeColor: barColor(negative, resolve) }), ...(axisInk && axis !== "none" && { axisColor: barColor(axisInk, resolve) }), axis,
    minLength: length(enhanced, "minLength", 10), maxLength: length(enhanced, "maxLength", 90),
    gradient: flag(enhanced, "gradient", true), showValue: flag(enhanced, "showValue", showValue) };
}
