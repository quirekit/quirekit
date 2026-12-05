import { zipSync } from "fflate";
import type { Element } from "@xmldom/xmldom";
import { readXlsxArrayMetadataPart } from "../../metadata/package";
import { openArchive } from "../../opc/archive";
import { relationshipOfType } from "../../opc/relationships";
import { child, children, parsePart, relationshipNs, rootOf, spreadNs, writePart } from "../../opc/xml";
import { featurePropertyRelationship } from "../../styles/checkbox/bags";
import { readXlsxReconciliationRules, writeXlsxReconciliationRules } from "../assembly/reconciliation";
import { readXlsxWorksheetDirectory } from "../open/directory";
import { updateXlsxWorkbookViews } from "../workbook-views";
import { retainXlsxCopyPeople, retainXlsxCopyPivots } from "./attachments";
import { checkXlsxCopyRuleFormulas, freezeXlsxCopiedCells, isolateXlsxCopyTableFormulas } from "./formulas";
import { createXlsxCopyParts, keepXlsxCopyRelationships, writeXlsxCopyContentTypes, xlsxCopyRelationships, xlsxCopyRole } from "./parts";
import { createXlsxCopyReferences } from "./references";
import { isolateXlsxCopySharedStrings } from "./strings";

const workbookChildren = new Set(["fileVersion", "workbookPr", "workbookProtection", "bookViews", "sheets", "definedNames", "calcPr", "pivotCaches"]);
const workbookPresentationRelationships = new Set([relationshipNs + "/styles", relationshipNs + "/theme", featurePropertyRelationship]);

/** @param part - Original structured table part. @param names - Case-insensitive table lookup for the copy. */
function recordTableNames(part: Element, names: Set<string>): void {
  for (const attribute of ["name", "displayName"]) {
    const name = part.getAttribute(attribute);
    if (name) names.add(name.toUpperCase());
  }
}

/** @param worksheet - Copied sheet. @param outside - Recognizes references to a missing source. */
function isolateHyperlinks(worksheet: Element, outside: (formula: string) => boolean): void {
  const links = child(worksheet, "hyperlinks");
  if (!links) return;
  for (const link of children(links, "hyperlink")) {
    const location = link.getAttribute("location");
    if (location && !link.getAttributeNS(relationshipNs, "id") && outside(location)) links.removeChild(link);
  }
  if (!children(links).length) worksheet.removeChild(links);
}

/** @param input - Standard XLSX at the approved source revision. @param worksheetName - Exact name shown in its tab.
 * @returns A separate workbook with one worksheet and the native resources necessary to open it. */
export function copyXlsxWorksheet(input: Uint8Array, worksheetName: string): Uint8Array {
  const source = openArchive(input);
  const office = relationshipOfType(xlsxCopyRelationships(source, ""), "officeDocument");
  const workbookPath = office?.path;
  if (!workbookPath) throw new Error("该文件没有可读取的 XLSX 工作簿。");
  const bookDocument = parsePart(source[workbookPath], workbookPath);
  const workbook = rootOf(bookDocument, spreadNs, "workbook");
  const relationships = xlsxCopyRelationships(source, workbookPath);
  const { entries } = readXlsxWorksheetDirectory(workbook, relationships, new Set());
  const selectedIndex = entries.findIndex(sheet => sheet.name === worksheetName);
  const selected = entries[selectedIndex];
  if (!selected) throw new Error(`找不到要复制的工作表 ${worksheetName}。`);
  const reconciliationRule = readXlsxReconciliationRules(workbook, entries).get(selected.id);
  const list = child(workbook, "sheets")!;
  const sheetNode = children(list, "sheet")[selectedIndex]!;
  const sheetRelationship = sheetNode.getAttributeNS(relationshipNs, "id")!;
  const omittedSheets = entries.filter(sheet => sheet !== selected);
  const graph = createXlsxCopyParts(source, new Set([workbookPath, ...omittedSheets.map(sheet => sheet.path)]));
  graph.add(selected.path, "worksheet");

  const tables = new Set<string>();
  const omittedTables = new Set<string>();
  for (const sheet of omittedSheets) {
    for (const relation of xlsxCopyRelationships(source, sheet.path).values()) {
      if (relation.type !== relationshipNs + "/table" || !relation.path) continue;
      recordTableNames(rootOf(parsePart(source[relation.path], relation.path), spreadNs, "table"), omittedTables);
    }
  }
  const tableParts = (graph.roles.get("table") ?? []).map(path => {
    const document = parsePart(graph.parts[path], path);
    const table = rootOf(document, spreadNs, "table");
    recordTableNames(table, tables);
    return { path, document, table };
  });

  const references = createXlsxCopyReferences(workbook, entries, selectedIndex, tables, omittedTables);
  const sheetDocument = parsePart(graph.parts[selected.path], selected.path);
  const worksheet = rootOf(sheetDocument, spreadNs, "worksheet");
  const cells = Array.from(worksheet.getElementsByTagNameNS(spreadNs, "c"));
  if (cells.some(cell => cell.hasAttribute("vm") || /^(?:_xlfn\.)?DISPIMG\(/iu.test(child(cell, "f")?.textContent?.trim() ?? ""))) {
    throw new Error("此工作表包含暂不能独立复制的格内图片或富数据。");
  }
  freezeXlsxCopiedCells(worksheet, worksheetName, references.outside);
  checkXlsxCopyRuleFormulas(worksheet, references.outside);
  isolateHyperlinks(worksheet, references.outside);
  for (const { path, document, table } of tableParts) {
    isolateXlsxCopyTableFormulas(table, references.outside);
    graph.parts[path] = writePart(document);
  }
  for (const path of graph.roles.get("chart") ?? []) {
    const chart = parsePart(graph.parts[path], path);
    if (Array.from(chart.getElementsByTagNameNS("*", "f")).some(node => references.outside(node.textContent ?? ""))) {
      throw new Error("此工作表的图表引用了副本之外的数据。");
    }
  }
  const kept = new Set([sheetRelationship, ...retainXlsxCopyPivots(source, workbook, relationships, graph, worksheetName)]);
  const people = retainXlsxCopyPeople(source, relationships, graph);
  if (people) kept.add(people);
  for (const relation of relationships.values()) {
    if (!relation.path || !workbookPresentationRelationships.has(relation.type)) continue;
    graph.add(relation.path, xlsxCopyRole(relation));
    kept.add(relation.id);
  }
  const strings = relationshipOfType(relationships, "sharedStrings");
  const stringBytes = isolateXlsxCopySharedStrings(worksheet, strings?.path ? source[strings.path] : undefined, strings?.path ?? "sharedStrings");
  if (strings?.path && stringBytes) {
    graph.parts[strings.path] = stringBytes;
    kept.add(strings.id);
  }
  if (cells.some(cell => cell.hasAttribute("cm"))) {
    const metadata = readXlsxArrayMetadataPart(source, relationships, workbookPath);
    if (!metadata?.owned || !metadata.relation.path) throw new Error("此工作表包含暂不能独立复制的原生单元格元数据。");
    graph.add(metadata.relation.path, "sheetMetadata");
    kept.add(metadata.relation.id);
  }

  // Reindex the selected sheet after editing dependent parts, discarding workbook metadata with wider scope.
  references.writeNames();
  for (const sheet of children(list, "sheet")) if (sheet !== sheetNode) list.removeChild(sheet);
  sheetNode.removeAttribute("state");
  updateXlsxWorkbookViews(workbook, entries, [{ id: selected.id, name: selected.name }]);
  for (const node of children(workbook)) if (!workbookChildren.has(node.localName ?? "")) workbook.removeChild(node);
  if (reconciliationRule) writeXlsxReconciliationRules(workbook, [{ id: selected.id, name: selected.name, reconciliationRule }]);
  graph.parts[workbookPath] = writePart(bookDocument);
  graph.parts[selected.path] = writePart(sheetDocument);
  keepXlsxCopyRelationships(source, graph.parts, "", new Set([office.id]));
  keepXlsxCopyRelationships(source, graph.parts, workbookPath, kept);
  writeXlsxCopyContentTypes(source, graph.parts, workbookPath);
  return zipSync(graph.parts, { level: 3 });
}
