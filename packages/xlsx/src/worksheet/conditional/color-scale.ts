import type { Element } from "@xmldom/xmldom";
import type { WorkbookConditionalColorScale, WorkbookConditionalColorStop } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { children, spreadNs } from "../../opc/xml";
import type { styleColorReader } from "../../styles/color";
import { readXlsxNumericThreshold, writeXlsxThresholdOperand } from "./threshold";

const nativeTypes = { minimum: "min", maximum: "max", number: "num", percent: "percent", percentile: "percentile", formula: "formula" } as const;

/** @param threshold - First group of elements. @param ink - Paired color from the second group.
 * @param resolve - Source theme and palette. @returns A supported stop, or undefined to retain the native rule. */
function readStop(threshold: Element, ink: Element, resolve: ReturnType<typeof styleColorReader>): WorkbookConditionalColorStop | undefined {
  if (threshold.localName !== "cfvo" || threshold.namespaceURI !== spreadNs || !hasKnownAttributes(threshold, ["type", "val"])
    || !hasKnownChildren(threshold, []) || ink.localName !== "color" || ink.namespaceURI !== spreadNs
    || !hasKnownAttributes(ink, ["rgb", "theme", "indexed", "tint"]) || !hasKnownChildren(ink, [])) return;
  const color = resolve(ink);
  if (!color) return;
  const type = threshold.getAttribute("type");
  if (type === "min" || type === "max") return { type: type === "min" ? "minimum" : "maximum", color };
  const raw = threshold.getAttribute("val")?.trim() ?? "";
  const bound = readXlsxNumericThreshold(type, raw);
  return bound && { ...bound, color };
}

/** @param rule - Native color scale rule. @param resolve - Source theme and palette.
 * @returns Editable scale when all stops and colors are represented. */
export function readXlsxColorScale(rule: Element, resolve: ReturnType<typeof styleColorReader>): WorkbookConditionalColorScale | undefined {
  if (!hasKnownAttributes(rule, ["type", "priority", "stopIfTrue"])) return;
  const [scale, extra] = children(rule);
  if (!scale || extra || scale.localName !== "colorScale" || scale.namespaceURI !== spreadNs || !hasKnownAttributes(scale, [])) return;
  const elements = children(scale);
  const count = elements.length / 2;
  if (count !== 2 && count !== 3) return;
  const stops: WorkbookConditionalColorStop[] = [];
  for (let index = 0; index < count; index++) {
    const stop = readStop(elements[index]!, elements[index + count]!, resolve);
    if (!stop) return;
    stops.push(stop);
  }
  return { kind: "colorScale", stops };
}

/** @param rule - Target native conditional rule. @param scale - Published color stops in application order. */
export function writeXlsxColorScale(rule: Element, scale: WorkbookConditionalColorScale): void {
  const document = rule.ownerDocument!;
  const colors = document.createElementNS(spreadNs, "colorScale");
  rule.setAttribute("type", "colorScale");
  for (const stop of scale.stops) {
    const bound = document.createElementNS(spreadNs, "cfvo");
    bound.setAttribute("type", nativeTypes[stop.type]);
    const operand = writeXlsxThresholdOperand(stop);
    if (operand !== undefined) bound.setAttribute("val", operand);
    colors.appendChild(bound);
  }
  for (const { color } of scale.stops) {
    const ink = document.createElementNS(spreadNs, "color");
    ink.setAttribute("rgb", "FF" + color.slice(1));
    colors.appendChild(ink);
  }
  rule.appendChild(colors);
}
