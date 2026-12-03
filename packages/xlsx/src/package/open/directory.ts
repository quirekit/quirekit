import type { Element } from "@xmldom/xmldom";
import { isWorkbookWorksheetVisible } from "@quirekit/workbook";
import type { PackageRelationship } from "../../opc/types";
import { child, children, readIndex, relationshipNs } from "../../opc/xml";
import { readPrintReferences } from "../names/print";
import type { XlsxWorksheetEntry, XlsxWorksheetPrintNames } from "./types";

/** @param workbook - SpreadsheetML workbook root. @param relationships - Native graph of sheet parts.
 * @param restrictions - Workbook-wide preservation policy. @returns Worksheet IDs, parts and initial visible sheet. */
export function readXlsxWorksheetDirectory(workbook: Element, relationships: ReadonlyMap<string, PackageRelationship>, restrictions: Set<string>) {
  const sheetPaths = new Map<string, string>();
  const sheetList = child(workbook, "sheets");
  if (!sheetList) throw new Error("XLSX 缺少工作表列表。");
  const entries = children(sheetList, "sheet").map((entry): XlsxWorksheetEntry => {
    const relationshipId = entry.getAttributeNS(relationshipNs, "id") ?? "";
    const id = entry.getAttribute("sheetId") || relationshipId;
    const name = entry.getAttribute("name") || "工作表";
    const relation = relationships.get(relationshipId);
    const path = relation?.path;
    if (!path || !relation.type.endsWith("/worksheet")) throw new Error(`无法打开工作表 ${name}。此工作台支持常规工作表。`);
    if (sheetPaths.has(id)) throw new Error("XLSX 包含重复的工作表标识。");
    sheetPaths.set(id, path);
    const state = entry.getAttribute("state");
    if (state && state !== "visible" && state !== "hidden" && state !== "veryHidden") restrictions.add("未知的工作表可见性");
    const visibility = state === "hidden" ? "hidden" : state && state !== "visible" ? "veryHidden" : undefined;
    return { id, name, path, visibility };
  });
  const views = child(workbook, "bookViews");
  const activeEntry = entries[readIndex(views && child(views, "workbookView"), "activeTab") ?? 0];
  const initialWorksheetId = (activeEntry && isWorkbookWorksheetVisible(activeEntry) ? activeEntry : entries.find(isWorkbookWorksheetVisible))?.id;
  if (!initialWorksheetId) throw new Error("XLSX 未包含可见的工作表。");
  return { entries, sheetPaths, initialWorksheetId };
}

/** @param printNames - Native scoped print areas and titles. @param entries - Worksheets in source order.
 * @param relationships - Workbook-level references whose targets must have unambiguous ownership.
 * @param worksheetRestrictions - Diagnostics restricting directory edits.
 * @returns Print definitions indexed by their original sheet ordinal. */
export function readXlsxWorksheetPrintNames(printNames: readonly Element[], entries: readonly XlsxWorksheetEntry[],
  relationships: ReadonlyMap<string, PackageRelationship>, worksheetRestrictions: Set<string>): XlsxWorksheetPrintNames {
  const printBySheet = new Map<number, Element[]>();
  for (const node of printNames) {
    const index = readIndex(node, "localSheetId") ?? -1;
    const group = printBySheet.get(index);
    if (group) group.push(node);
    else printBySheet.set(index, [node]);
  }
  const unknownPrintOwner = [...printBySheet.keys()].some(index => index < 0 || index >= entries.length);
  if (unknownPrintOwner || printNames.some(node => {
    const owner = entries[readIndex(node, "localSheetId") ?? -1];
    return !owner || !readPrintReferences(node, owner.name);
  })) worksheetRestrictions.add("无法定位的打印区域或打印标题");
  const partUses = new Set<string>();
  for (const relation of relationships.values()) {
    const target = relation.path?.toLowerCase();
    if (!target) continue;
    if (partUses.has(target)) worksheetRestrictions.add("多个关系共用同一工作簿部件");
    partUses.add(target);
  }
  return { printBySheet, unknownPrintOwner };
}
