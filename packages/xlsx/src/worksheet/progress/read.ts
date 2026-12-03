import type { Element } from "@xmldom/xmldom";
import { formatWorkbookColumn, formatWorkbookRange, parseWorkbookRange } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex, spreadNs } from "../../opc/xml";
import type { styleColorReader } from "../../styles/color";
import type { XlsxDifferentialStyle } from "../../styles/types";
import { xlsxConditionExtensions } from "../conditional/extensions";
import { hasXlsxSolidProgress } from "./solid";
import type { XlsxProgressPresentation } from "./types";

/** @param node - SpreadsheetML rule. @param anchor - Relative cell at the top left. @param styles - Parsed differential records.
 * @returns Whether it supplies only the percentage display for a progress region. */
function isProgressLabel(node: Element, anchor: string, styles: readonly (XlsxDifferentialStyle | undefined)[]): boolean {
  const style = styles[readIndex(node, "dxfId") ?? -1];
  const formula = child(node, "formula");
  return node.getAttribute("type") === "expression" && Boolean(readIndex(node, "priority"))
    && hasKnownAttributes(node, ["type", "priority", "dxfId"]) && style?.progressPercent === true && Object.keys(style).length === 1
    && children(node).length === 1 && formula?.namespaceURI === spreadNs && hasKnownAttributes(formula, [])
    && hasKnownChildren(formula, []) && formula.textContent?.trim().toUpperCase() === `ISNUMBER(${anchor})`;
}

/** @param rule - SpreadsheetML rule. @param resolve - Producer palette. @returns Fixed 0–1 bar color if its geometry is supported. */
function barColor(rule: Element, resolve: ReturnType<typeof styleColorReader>): string | undefined {
  const bar = child(rule, "dataBar");
  if (rule.getAttribute("type") !== "dataBar" || !readIndex(rule, "priority") || !hasKnownAttributes(rule, ["type", "priority"])
    || !bar || bar.namespaceURI !== spreadNs || !hasKnownAttributes(bar, ["minLength", "maxLength", "showValue"])
    || !["", "1", "true"].includes(bar.getAttribute("showValue") ?? "")) return;
  const parts = children(bar), [low, high, color] = parts;
  if (parts.length !== 3 || color?.localName !== "color" || color.namespaceURI !== spreadNs
    || !hasKnownAttributes(color, ["rgb", "theme", "indexed", "tint"]) || !hasKnownChildren(color, [])
    || ![low, high].every((bound, index) => bound?.namespaceURI === spreadNs && bound.localName === "cfvo"
      && hasKnownAttributes(bound, ["type", "val"]) && hasKnownChildren(bound, [])
      && bound.getAttribute("type") === "num" && bound.getAttribute("val") === String(index))) return;
  return resolve(color);
}

/** @param worksheet - Source worksheet. @param sheetId - Worksheet coordinates. @param styles - Parsed differentials.
 * @param resolve - Producer palette. @returns Candidate progress presentations indexed by their exact range. */
export function readXlsxProgressFormats(worksheet: Element, sheetId: string, styles: readonly (XlsxDifferentialStyle | undefined)[],
  resolve: ReturnType<typeof styleColorReader>): ReadonlyMap<string, XlsxProgressPresentation> {
  const solid = xlsxConditionExtensions(worksheet);
  const bars = new Map<string, XlsxProgressPresentation>(), labels = new Map<string, Element>();
  const duplicates = new Set<string>();
  for (const container of children(worksheet, "conditionalFormatting")) {
    const raw = container.getAttribute("sqref")?.trim() ?? "";
    if (!raw || /\s/u.test(raw) || container.namespaceURI !== spreadNs || !hasKnownAttributes(container, ["sqref"])) continue;
    try {
      const range = parseWorkbookRange(sheetId, raw), key = formatWorkbookRange(range);
      const anchor = formatWorkbookColumn(range.startColumn) + (range.startRow + 1);
      for (const rule of children(container, "cfRule")) {
        if (rule.namespaceURI !== spreadNs) continue;
        if (isProgressLabel(rule, anchor, styles)) {
          if (labels.has(key)) duplicates.add(key);
          labels.set(key, rule);
          continue;
        }
        const color = barColor(rule, resolve), bar = child(rule, "dataBar");
        if (!color || !bar) continue;
        const wps = Boolean(solid && children(rule).length === 2 && hasXlsxSolidProgress(rule, raw, solid));
        const native = children(rule).length === 1 && bar.getAttribute("minLength") === "0" && bar.getAttribute("maxLength") === "100";
        if (!wps && !native) continue;
        if (bars.has(key)) duplicates.add(key);
        bars.set(key, { color, conditions: [rule], wps });
      }
    } catch { /* Unhandled records remain under the existing file-preservation boundary. */ }
  }
  for (const [key, bar] of bars) {
    const label = labels.get(key);
    if (duplicates.has(key) || !bar.wps && !label) bars.delete(key);
    else if (!bar.wps && label) bars.set(key, { ...bar, conditions: [...bar.conditions, label] });
  }
  return bars;
}
