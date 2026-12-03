import type { Element } from "@xmldom/xmldom";
import type { WorkbookFilterOperator } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { spreadNs } from "../../opc/xml";

/** Namespace of the AutoFilter extent setting saved by WPS. */
export const wpsFilterNamespace = "http://www.wps.cn/officeDocument/2017/etCustomData";

/** @param node - A child of the native autoFilter. @returns Whether it is an empty extension list. */
export function isEmptyXlsxFilterExtension(node: Element): boolean {
  return node.namespaceURI === spreadNs && node.localName === "extLst" && hasKnownAttributes(node, []) && hasKnownChildren(node, []);
}

/** Mapping from the portable comparison codes to SpreadsheetML ST_FilterOperator. */
export const xlsxFilterOperator: Readonly<Record<WorkbookFilterOperator, string>> = {
  eq: "equal", ne: "notEqual", gt: "greaterThan", gte: "greaterThanOrEqual", lt: "lessThan", lte: "lessThanOrEqual"
};

/** @param tag - Saved comparison, defaulting to equal per the worksheet format. @returns Understood operator. */
export function readXlsxFilterOperator(tag: string | null): WorkbookFilterOperator | undefined {
  const known = Object.keys(xlsxFilterOperator) as WorkbookFilterOperator[];
  return known.find(operator => xlsxFilterOperator[operator] === (tag || "equal"));
}
