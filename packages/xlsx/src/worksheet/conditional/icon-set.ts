import type { Element } from "@xmldom/xmldom";
import { formatWorkbookRange, workbookConditionalIconSetSizes,
  type WorkbookConditionalFormat, type WorkbookConditionalIconSet, type WorkbookConditionalIconSetName, type WorkbookConditionalIconThreshold } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { children, spreadNs } from "../../opc/xml";
import { appendXlsxConditionalElement as append, xlsxConditionalNamespace, xlsxConditionalOperands } from "./extensions";
import { readXlsxConditionalFlag as flag, readXlsxNumericThreshold, writeXlsxThresholdOperand } from "./threshold";

/** Presets introduced in the Office 2010 worksheet extension. */
export const xlsxExtendedIconSets: ReadonlySet<WorkbookConditionalIconSetName> = new Set(["3Stars", "3Triangles", "5Boxes"]);

/** @param bound - Native threshold. @param extended - Whether its value uses a child formula.
 * @param legacyPercentile - Base icon set using a global percentile flag.
 * @returns The rule's threshold, including the boundary comparator. */
function readThreshold(bound: Element, extended: boolean, legacyPercentile: boolean): WorkbookConditionalIconThreshold | undefined {
  if (!hasKnownAttributes(bound, extended ? ["type", "gte"] : ["type", "gte", "val"])
    || !hasKnownChildren(bound, extended ? ["f"] : [], bound.namespaceURI, { f: xlsxConditionalOperands })) return;
  const [expression] = children(bound);
  if (expression && (!hasKnownAttributes(expression, []) || !hasKnownChildren(expression, []))) return;
  const nativeType = bound.getAttribute("type");
  const type = legacyPercentile && nativeType === "num" ? "percentile" : nativeType;
  const text = (extended ? expression?.textContent : bound.getAttribute("val"))?.trim() ?? "";
  const operand = readXlsxNumericThreshold(type, text);
  return operand && { ...operand, inclusive: flag(bound, "gte", true) };
}

/** @param rule - Standalone native icon rule. @returns An editable preset with the native comparison semantics. */
export function readXlsxIconSet(rule: Element): WorkbookConditionalIconSet | undefined {
  if (rule.getAttribute("type") !== "iconSet") return;
  const namespace = rule.namespaceURI, extended = namespace === xlsxConditionalNamespace;
  if ((!extended && namespace !== spreadNs)
    || !hasKnownAttributes(rule, extended ? ["type", "priority", "stopIfTrue", "id"] : ["type", "priority", "stopIfTrue"])
    || !hasKnownChildren(rule, ["iconSet"])) return;
  const [native] = children(rule);
  if (!native || !hasKnownAttributes(native, extended ? ["iconSet", "showValue", "reverse", "percent", "custom"]
    : ["iconSet", "showValue", "reverse", "percent"]) || flag(native, "custom")) return;
  const set = (native.hasAttribute("iconSet") ? native.getAttribute("iconSet") : "3TrafficLights1") as WorkbookConditionalIconSetName;
  if (!Object.hasOwn(workbookConditionalIconSetSizes, set) || (!extended && xlsxExtendedIconSets.has(set))) return;
  const bounds = children(native);
  if (bounds.length !== workbookConditionalIconSetSizes[set] || bounds.some(bound => bound.localName !== "cfvo" || bound.namespaceURI !== namespace)) return;
  const percentile = !extended && flag(native, "percent");
  const thresholds = bounds.slice(1).map(bound => readThreshold(bound, extended, percentile));
  if (!thresholds.every(operand => operand !== undefined)) return;
  return { kind: "iconSet", set, thresholds, showValue: flag(native, "showValue", true), reverse: flag(native, "reverse") };
}

/** @param rule - Native conditional rule. @param icons - Published icon settings. */
export function writeXlsxIconSet(rule: Element, icons: WorkbookConditionalIconSet): void {
  const extended = rule.namespaceURI === xlsxConditionalNamespace;
  const namespace = extended ? xlsxConditionalNamespace : spreadNs, prefix = extended ? "x14:" : "";
  rule.setAttribute("type", "iconSet");
  const node = append(rule, namespace, prefix + "iconSet");
  node.setAttribute("iconSet", icons.set);
  if (!icons.showValue) node.setAttribute("showValue", "0");
  if (icons.reverse) node.setAttribute("reverse", "1");
  const lowest = { type: "percent", value: 0, inclusive: true } as const;
  for (const bound of [lowest, ...icons.thresholds]) {
    const value = append(node, namespace, prefix + "cfvo");
    value.setAttribute("type", bound.type === "number" ? "num" : bound.type);
    if (!bound.inclusive) value.setAttribute("gte", "0");
    const operand = writeXlsxThresholdOperand(bound, extended)!;
    if (extended) append(value, xlsxConditionalOperands, "xm:f", operand);
    else value.setAttribute("val", operand);
  }
}

/** @param worksheet - Source worksheet. @param format - Actual rule and ranges. @param priority - Global one-based rank.
 * @returns The standalone rule group collected into the worksheet's x14 extension. */
export function writeXlsxExtendedIconSet(worksheet: Element, format: WorkbookConditionalFormat, priority: number): Element {
  if (format.predicate.kind !== "iconSet") throw new Error("Expected an icon rule.");
  const group = worksheet.ownerDocument!.createElementNS(xlsxConditionalNamespace, "x14:conditionalFormatting");
  const rule = append(group, xlsxConditionalNamespace, "x14:cfRule");
  rule.setAttribute("priority", String(priority));
  rule.setAttribute("id", "{" + uuidv4().toUpperCase() + "}");
  writeXlsxIconSet(rule, format.predicate);
  append(group, xlsxConditionalOperands, "xm:sqref", format.ranges.map(formatWorkbookRange).join(" "));
  return group;
}
