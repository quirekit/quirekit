import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, spreadNs } from "../../opc/xml";

const validationUri = "{CCE6A557-97BC-4B89-ADB6-D9C93CAAB3DF}";
const spreadsheet2010 = "http://schemas.microsoft.com/office/spreadsheetml/2009/9/main";
const spreadsheetFormula = "http://schemas.microsoft.com/office/excel/2006/main";

/** @param node - Worksheet extension. @returns Whether it identifies Office 2010 validation. */
export function isXlsxValidationExtension(node: Element): boolean {
  return node.namespaceURI === spreadNs && node.localName === "ext" && node.getAttribute("uri")?.toUpperCase() === validationUri;
}

/** @param worksheet - Worksheet part. @returns Its Office 2010 validation extensions. */
export function findXlsxValidationExtensions(worksheet: Element): Element[] {
  return children(worksheet, "extLst").flatMap(group => children(group).filter(isXlsxValidationExtension));
}

/** @param extension - Office 2010 validation extension. @returns Its validation container when the wrapper is understood. */
export function readXlsxValidationExtension(extension: Element): Element | undefined {
  if (!hasKnownAttributes(extension, ["uri"]) || !hasKnownChildren(extension, ["dataValidations"], spreadsheet2010)) return;
  return child(extension, "dataValidations");
}

/** @param entry - Candidate rule. @param attributes - Known unqualified rule attributes.
 * @returns Formula and targets from an understood Office 2010 rule. */
export function readXlsxExtendedValidation(entry: Element, attributes: readonly string[]): { first: string; second: string; targets: string } | undefined {
  if (entry.namespaceURI !== spreadsheet2010 || entry.localName !== "dataValidation" || !["list", "custom"].includes(entry.getAttribute("type") ?? "")
    || !hasKnownAttributes(entry, attributes) || !hasKnownChildren(entry, ["formula1", "sqref"], spreadsheet2010, { sqref: spreadsheetFormula })) return;
  const formula = child(entry, "formula1"), positions = child(entry, "sqref");
  if (!formula || !positions || !hasKnownAttributes(formula, []) || !hasKnownChildren(formula, ["f"], spreadsheetFormula)) return;
  const expression = child(formula, "f");
  if (!expression || !hasKnownAttributes(expression, []) || !hasKnownChildren(expression, [])
    || !hasKnownAttributes(positions, []) || !hasKnownChildren(positions, [])) return;
  return { first: expression.textContent ?? "", second: "", targets: positions.textContent ?? "" };
}
