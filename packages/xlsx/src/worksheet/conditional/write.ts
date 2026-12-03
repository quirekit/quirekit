import type { Element } from "@xmldom/xmldom";
import { copyWorkbookConditionalFormats, formatWorkbookRange, formatWorkbookSpillReferences, type WorkbookConditionalFormat, type WorkbookConditionalPredicate,
  type WorkbookProgressValidationRule, type WorkbookRange } from "@quirekit/workbook";
import { children, spreadNs } from "../../opc/xml";
import type { XlsxDifferentialStyle } from "../../styles/types";
import { writeXlsxProgressFormats } from "../progress/write";
import { writeXlsxDataBar } from "./write-bar";
import { writeXlsxColorScale } from "./color-scale";
import { writeXlsxExtendedIconSet, writeXlsxIconSet, xlsxExtendedIconSets } from "./icon-set";
import { writeXlsxConditionalExtensions } from "./extensions";
import { writeXlsxComputedTextRule, writeXlsxLiteralTextRule } from "./text";

const later = new Set([
  "dataValidations", "hyperlinks", "printOptions", "pageMargins", "pageSetup", "headerFooter", "rowBreaks",
  "colBreaks", "customProperties", "cellWatches", "ignoredErrors", "smartTags", "drawing", "legacyDrawing",
  "legacyDrawingHF", "picture", "oleObjects", "controls", "webPublishItems", "tableParts", "extLst"
]);

/** @param node - Native cfRule element. @param text - Formula without its leading equals sign. */
function appendFormula(node: Element, text: string): void {
  const formula = node.ownerDocument!.createElementNS(spreadNs, "formula");
  formula.appendChild(node.ownerDocument!.createTextNode(text));
  node.appendChild(formula);
}

/** @param node - Native cfRule element. @param test - Workbook predicate. @param anchor - Rule's first source region. */
function writePredicate(node: Element, test: Exclude<WorkbookConditionalPredicate, { kind: "dataBar" | "colorScale" | "iconSet" }>, anchor: WorkbookRange): void {
  switch (test.kind) {
    case "duplicate":
    case "unique":
      node.setAttribute("type", test.kind === "duplicate" ? "duplicateValues" : "uniqueValues");
      break;
    case "number":
      node.setAttribute("type", "cellIs");
      node.setAttribute("operator", test.operator);
      for (const value of [test.first, test.second]) {
        if (value === undefined) continue;
        appendFormula(node, String(value));
      }
      break;
    case "formula":
      node.setAttribute("type", "expression");
      appendFormula(node, formatWorkbookSpillReferences(test.formula, "function").formula.slice(1));
      break;
    case "text":
      writeXlsxLiteralTextRule(node, test, anchor);
      break;
    case "rank":
      node.setAttribute("type", "top10");
      node.setAttribute("rank", String(test.count));
      if (test.bottom) node.setAttribute("bottom", "1");
      if (test.percent) node.setAttribute("percent", "1");
      break;
    case "average":
      node.setAttribute("type", "aboveAverage");
      if (test.below) node.setAttribute("aboveAverage", "0");
      if (test.inclusive) node.setAttribute("equalAverage", "1");
      break;
  }
}

/** @param worksheet - Final native worksheet. @param sheetId - Owner identity. @param rules - Committed conditional formats.
 * @param register - Adds a shared differential record and returns its index. @param progress - Progress projected into native rules. */
export function writeXlsxConditionalFormats(worksheet: Element, sheetId: string, rules: readonly WorkbookConditionalFormat[],
  register: (style: XlsxDifferentialStyle) => number, progress: readonly WorkbookProgressValidationRule[] = []): void {
  const sorted = copyWorkbookConditionalFormats(sheetId, rules);
  const document = worksheet.ownerDocument!;
  for (const previous of children(worksheet, "conditionalFormatting")) worksheet.removeChild(previous);
  const next = children(worksheet).find(node => later.has(node.localName ?? "")) ?? null;
  const first = progress.length ? writeXlsxProgressFormats(worksheet, next, progress, register({ progressPercent: true })) : 1;
  const extensions: Element[] = [];
  for (const [index, rule] of sorted.entries()) {
    const priority = index + first;
    if (rule.predicate.kind === "text" && rule.predicate.operand.kind === "formula") {
      extensions.push(writeXlsxComputedTextRule(worksheet, rule, priority));
      continue;
    }
    if (rule.predicate.kind === "iconSet" && xlsxExtendedIconSets.has(rule.predicate.set)) {
      extensions.push(writeXlsxExtendedIconSet(worksheet, rule, priority));
      continue;
    }
    const container = document.createElementNS(spreadNs, "conditionalFormatting");
    const sqref = rule.ranges.map(formatWorkbookRange).join(" ");
    container.setAttribute("sqref", sqref);
    const native = document.createElementNS(spreadNs, "cfRule");
    if (rule.predicate.kind === "dataBar") {
      const extension = writeXlsxDataBar(native, rule.predicate, sqref);
      if (extension) extensions.push(extension);
    } else if (rule.predicate.kind === "colorScale") {
      writeXlsxColorScale(native, rule.predicate);
    } else if (rule.predicate.kind === "iconSet") {
      writeXlsxIconSet(native, rule.predicate);
    } else {
      writePredicate(native, rule.predicate, rule.ranges[0]!);
      native.setAttribute("dxfId", String(register(rule.style)));
    }
    native.setAttribute("priority", String(priority));
    if (rule.stopIfTrue) native.setAttribute("stopIfTrue", "1");
    container.appendChild(native);
    worksheet.insertBefore(container, next);
  }
  writeXlsxConditionalExtensions(worksheet, extensions);
}
