import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes } from "../opc/shape";
import { child, children, spreadNs } from "../opc/xml";
import { isXlsxCalculationMetadata } from "./calculation-metadata";
import { isXlsxDashboardExtension } from "./dashboard";
import { isXlsxMergeRecipeExtension } from "./assembly/merge";
import { isXlsxReconciliationRuleExtension } from "./assembly/reconciliation";
import { isXlsxSlicerCacheExtension } from "../pivot/slicer/xml";

/** @param workbook - Native workbook metadata. @returns Whether each extension has a known, nonoverlapping owner. */
export function hasKnownWorkbookExtensions(workbook: Element): boolean {
  const list = child(workbook, "extLst");
  if (!list) return true;
  const entries = children(list);
  if (list.namespaceURI !== spreadNs || !hasKnownAttributes(list, []) || !entries.length) return false;
  const kinds = entries.map(entry => isXlsxCalculationMetadata(entry) ? "calculation" : isXlsxMergeRecipeExtension(entry) ? "merge"
    : isXlsxDashboardExtension(entry) ? "dashboard" : isXlsxReconciliationRuleExtension(entry) ? "reconciliation"
      : isXlsxSlicerCacheExtension(entry) ? "slicerCache" : null);
  return !kinds.includes(null) && new Set(kinds).size === kinds.length;
}
