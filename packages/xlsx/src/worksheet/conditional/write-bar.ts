import type { Element } from "@xmldom/xmldom";
import type { WorkbookConditionalBarBound, WorkbookConditionalDataBar } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { spreadNs } from "../../opc/xml";
import { appendXlsxConditionalElement as append, xlsxConditionalNamespace, xlsxConditionalOperands, xlsxConditionalReferenceUri } from "./extensions";
import { writeXlsxThresholdOperand } from "./threshold";

/** @param owner - Data bar. @param bound - Authored endpoint. @param first - Lower versus upper threshold.
 * @param extended - Office 2010 rule with independent automatic threshold types. */
function writeBound(owner: Element, bound: WorkbookConditionalBarBound, first: boolean, extended: boolean): void {
  const external = bound.type === "automatic" && extended ? first ? "autoMin" : "autoMax"
    : bound.type === "automatic" || bound.type === "extreme" ? first ? "min" : "max" : bound.type === "number" ? "num" : bound.type;
  const node = append(owner, extended ? xlsxConditionalNamespace : spreadNs, extended ? "x14:cfvo" : "cfvo");
  node.setAttribute("type", external);
  const operand = writeXlsxThresholdOperand(bound, extended);
  if (operand !== undefined) {
    if (extended) append(node, xlsxConditionalOperands, "xm:f", operand);
    else node.setAttribute("val", operand);
  }
}

/** @param parent - Bar payload. @param name - Qualified native color element. @param color - Opaque canonical RGB. */
function appendColor(parent: Element, name: string, color: string): void {
  append(parent, parent.namespaceURI!, name).setAttribute("rgb", "FF" + color.slice(1));
}

/** @param native - Base priority rule in the sheet. @param rule - Canonical bar settings. @param sqref - Matching native region list.
 * @returns An Office 2010 companion group where the standard rule cannot retain the display semantics. */
export function writeXlsxDataBar(native: Element, rule: WorkbookConditionalDataBar, sqref: string): Element | undefined {
  const { minimum, maximum, color, negativeColor, axis, gradient, showValue } = rule;
  const extended = minimum.type === "automatic" || maximum.type === "automatic" || axis !== "none" || !gradient || negativeColor !== undefined;
  const shortest = rule.minLength ?? 0, longest = rule.maxLength ?? 100;
  const legacyLengths = extended && shortest === 0 && longest === 100;
  native.setAttribute("type", "dataBar");
  const fallback = append(native, spreadNs, "dataBar");
  fallback.setAttribute("minLength", String(legacyLengths ? 10 : shortest));
  fallback.setAttribute("maxLength", String(legacyLengths ? 90 : longest));
  fallback.setAttribute("showValue", showValue ? "1" : "0");
  writeBound(fallback, minimum, true, false);
  writeBound(fallback, maximum, false, false);
  appendColor(fallback, "color", color);
  if (!extended) return;

  // Both readers see the same application ranges and rule order. The enhanced member supplies display-only fields.
  const id = "{" + uuidv4().toUpperCase() + "}";
  const reference = append(append(native, spreadNs, "extLst"), spreadNs, "ext");
  reference.setAttribute("uri", xlsxConditionalReferenceUri);
  append(reference, xlsxConditionalNamespace, "x14:id", id);
  const group = native.ownerDocument!.createElementNS(xlsxConditionalNamespace, "x14:conditionalFormatting");
  const companion = append(group, xlsxConditionalNamespace, "x14:cfRule");
  companion.setAttribute("type", "dataBar");
  companion.setAttribute("id", id);
  const bar = append(companion, xlsxConditionalNamespace, "x14:dataBar");
  bar.setAttribute("minLength", String(shortest));
  bar.setAttribute("maxLength", String(longest));
  bar.setAttribute("showValue", showValue ? "1" : "0");
  bar.setAttribute("gradient", gradient ? "1" : "0");
  bar.setAttribute("axisPosition", axis);
  bar.setAttribute("negativeBarColorSameAsPositive", negativeColor ? "0" : "1");
  writeBound(bar, minimum, true, true);
  writeBound(bar, maximum, false, true);
  if (negativeColor) appendColor(bar, "x14:negativeFillColor", negativeColor);
  if (axis !== "none") appendColor(bar, "x14:axisColor", rule.axisColor ?? "#000000");
  append(group, xlsxConditionalOperands, "xm:sqref", sqref);
  return group;
}
