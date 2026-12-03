import type { WorkbookSnapshot } from "@quirekit/workbook";
import { strToU8 } from "fflate";
import { relationshipsPath } from "../opc/relationships";
import { child, contentTypeNs, packageRelationshipNs, parsePart, relationshipNs, rootOf, spreadNs } from "../opc/xml";
import { createXlsxWorksheetPart } from "../worksheet/template";
import type { XlsxPackage } from "./types";
import { updateXlsxWorkbookViews } from "./workbook-views";
import { writeXlsxWorksheetVisibility } from "./worksheets";

/**
 * @param snapshot - New document.
 * @returns Empty standard OPC parts ready for the common worksheet writer.
 */
export function newXlsxPackage(snapshot: WorkbookSnapshot): XlsxPackage {
  const workbookPath = "xl/workbook.xml";
  const sheetPaths = new Map<string, string>();
  const overrides: string[] = [`<Override PartName="/${workbookPath}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`];
  const relations: string[] = [];
  const parts: Record<string, Uint8Array> = {};
  const workbookXml = parsePart(strToU8(`<workbook xmlns="${spreadNs}" xmlns:r="${relationshipNs}"><workbookPr/><sheets/></workbook>`), workbookPath);
  const workbook = rootOf(workbookXml, spreadNs, "workbook");
  child(workbook, "workbookPr")!.setAttribute("date1904", snapshot.dateSystem === "1904" ? "1" : "0");
  const sheets = child(workbook, "sheets")!;
  snapshot.sheets.forEach((sheet, index) => {
    const serial = index + 1;
    const id = `rId${serial}`;
    const target = `worksheets/sheet${serial}.xml`;
    const path = `xl/${target}`;
    sheetPaths.set(sheet.id, path);
    const element = workbookXml.createElementNS(spreadNs, "sheet");
    element.setAttribute("name", sheet.name);
    element.setAttribute("sheetId", String(serial));
    element.setAttributeNS(relationshipNs, "r:id", id);
    writeXlsxWorksheetVisibility(element, sheet);
    sheets.appendChild(element);
    relations.push(`<Relationship Id="${id}" Type="${relationshipNs}/worksheet" Target="${target}"/>`);
    overrides.push(`<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
    parts[path] = createXlsxWorksheetPart();
  });
  updateXlsxWorkbookViews(workbook, snapshot.sheets, snapshot.sheets);
  parts["[Content_Types].xml"] = strToU8(`<Types xmlns="${contentTypeNs}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${overrides.join("")}</Types>`);
  parts["_rels/.rels"] = strToU8(`<Relationships xmlns="${packageRelationshipNs}"><Relationship Id="rId1" Type="${relationshipNs}/officeDocument" Target="${workbookPath}"/></Relationships>`);
  const relPath = relationshipsPath(workbookPath);
  parts[relPath] = strToU8(`<Relationships xmlns="${packageRelationshipNs}">${relations.join("")}</Relationships>`);
  return { parts, workbookPath, workbookXml, sheetPaths, relationships: new Map() };
}
