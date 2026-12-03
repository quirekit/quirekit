import type { Element } from "@xmldom/xmldom";
import { copyWorkbookValidations, formatWorkbookRange, formatWorkbookSpillReferences, formatWorkbookValidationReference, isWorkbookTextValidationType,
  type WorkbookRange, type WorkbookValidationDefinition, type WorkbookValidationMessage, type WorkbookValidationRule } from "@quirekit/workbook";
import { child, children, spreadNs } from "../../opc/xml";
import { encodeXlsxText } from "../text";
import { xlsxImageValidationFormula } from "./image";
import { xlsxTextValidationFormula } from "./text";
import { findXlsxValidationExtensions } from "./extended";
import { writeXlsxPortableListOptions } from "./list-options/portable";
import type { XlsxListOptionsRecord } from "./list-options/types";

const afterValidations = new Set([
  "hyperlinks", "printOptions", "pageMargins", "pageSetup", "headerFooter", "rowBreaks", "colBreaks",
  "customProperties", "cellWatches", "ignoredErrors", "smartTags", "drawing", "legacyDrawing", "legacyDrawingHF",
  "picture", "oleObjects", "controls", "webPublishItems", "tableParts", "extLst"
]);

/** @param entry - New native rule. @param prefix - Native message role. @param value - Authored message state. */
function applyMessage(entry: Element, prefix: "prompt" | "error", value?: WorkbookValidationMessage): void {
  if (!value) return;
  entry.setAttribute(prefix === "prompt" ? "showInputMessage" : "showErrorMessage", value.enabled === false ? "0" : "1");
  if (value.title) entry.setAttribute(prefix + "Title", encodeXlsxText(value.title));
  if (value.message) entry.setAttribute(prefix, encodeXlsxText(value.message));
}

/** @param definition - Portable validation definition. @param range - Target supplying relative references.
 * @param sheetName - Final name for a stored worksheet identity.
 * @returns Native formula text in schema order. */
function formulas(definition: WorkbookValidationDefinition, range: WorkbookRange, sheetName: (id: string) => string): readonly (string | number)[] {
  if (definition.type === "any") return [];
  if (definition.type === "custom") return [formatWorkbookSpillReferences(definition.formula, "function").formula.slice(1)];
  if (definition.type === "progress") return [0, 1];
  if (definition.type === "image") return [xlsxImageValidationFormula(range)];
  if (definition.type === "list") {
    const { source } = definition;
    if (source.kind === "broken") return ["#REF!"];
    if (source.kind === "options") return ['"' + source.values.join(",") + '"'];
    const reference = formatWorkbookValidationReference(source, sheetName, true);
    return [formatWorkbookSpillReferences(reference, "function").formula];
  }
  if ("operator" in definition) return definition.second === undefined ? [definition.first] : [definition.first, definition.second];
  return [xlsxTextValidationFormula(definition.type)];
}

/** @param worksheet - Sheet whose native rules have changed. @param sheetId - Canonical owner.
 * @param source - Final rules in this sheet's coordinates. @param names - Final worksheet names by identity. */
export function writeXlsxValidations(worksheet: Element, sheetId: string, source: readonly WorkbookValidationRule[] | undefined,
  names: ReadonlyMap<string, string>): void {
  const original = child(worksheet, "dataValidations");
  const rules = copyWorkbookValidations(sheetId, source ?? []);
  // The package admits this write only after all rules in the extension are decoded.
  for (const extension of findXlsxValidationExtensions(worksheet)) {
    const group = extension.parentNode as Element;
    group.removeChild(extension);
    if (!children(group).length) worksheet.removeChild(group);
  }
  if (!rules.length) {
    if (original) worksheet.removeChild(original);
    writeXlsxPortableListOptions(worksheet, []);
    return;
  }
  const document = worksheet.ownerDocument!;
  const container = document.createElementNS(spreadNs, "dataValidations");
  const records: XlsxListOptionsRecord[] = [];
  container.setAttribute("count", String(rules.length));
  /** @param id - Explicit source sheet. @returns Its current file name. */
  function sheetName(id: string): string {
    const name = names.get(id);
    if (!name) throw new Error("数据有效性的来源工作表不在此工作簿内。");
    return name;
  }
  for (const { range, definition } of rules) {
    const entry = document.createElementNS(spreadNs, "dataValidation");
    entry.setAttribute("type", definition.type === "any" ? "none" : definition.type === "progress" ? "decimal"
      : definition.type === "image" || isWorkbookTextValidationType(definition.type) ? "custom" : definition.type);
    const targets = formatWorkbookRange(range);
    entry.setAttribute("sqref", targets);
    if (definition.allowBlank) entry.setAttribute("allowBlank", "1");
    if ("operator" in definition) entry.setAttribute("operator", definition.operator);
    if (definition.type === "progress") entry.setAttribute("operator", "between");
    if (definition.type === "list" && definition.dropdown === false) entry.setAttribute("showDropDown", "1");
    applyMessage(entry, "prompt", definition.prompt);
    applyMessage(entry, "error", definition.alert);
    if (definition.alert) entry.setAttribute("errorStyle", definition.alert.level);
    const values = formulas(definition, range, sheetName);
    if (definition.type === "list" && (definition.multiple || definition.optionColors)) {
      records.push({ targets, formula: String(values[0]), settings: definition });
    }
    for (const [index, value] of values.entries()) {
      const formula = document.createElementNS(spreadNs, "formula" + (index + 1));
      formula.appendChild(document.createTextNode(String(value)));
      entry.appendChild(formula);
    }
    container.appendChild(entry);
  }
  if (original) worksheet.replaceChild(container, original);
  else worksheet.insertBefore(container, children(worksheet).find(node => afterValidations.has(node.localName ?? "")) ?? null);
  writeXlsxPortableListOptions(worksheet, records);
}
