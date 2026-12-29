import { XMLParser } from "fast-xml-parser";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { OFDDocument, type OFDDocumentOpenAction } from "../index";
import { openOFDSource } from "../preservation";
import { readOFDScene } from "../scene";

const fontBytes = Uint8Array.of(0x00, 0x01, 0x00, 0x00);
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_"
});

describe("OFD typed actions", describeTypedActions);

/** Defines action serialization and ownership validation coverage. */
function describeTypedActions(): void {
  it("writes page, graphic, and outline actions with resolved IDs", testActionSerialization);
  it("reports invalid action targets through standard validation", testActionValidation);
  it("writes only typed document-open actions in standard document order", testDocumentOpenActions);
  it("round-trips attachment actions with all standard Region operations", testRegionRoundTrip);
  it("rejects an empty or malformed explicit Region", testRegionValidation);
}

/** Verifies the authored path goes through XML and the normal fixed-layout scene reader. */
async function testRegionRoundTrip(): Promise<void> {
  const document = OFDDocument.create();
  const attachment = document.addAttachment(Uint8Array.of(1, 2, 3), { name: "guide.txt" });
  const region = [
    { start: [1, 2], commands: [
      { type: "line", x: 21, y: 2 },
      { type: "quadratic", controlX: 31, controlY: 2, x: 31, y: 8 },
      { type: "cubic", control1X: 31, control1Y: 12, control2X: 29, control2Y: 16, x: 25, y: 16 },
      { type: "arc", radiusX: 6, radiusY: 4, rotation: 15, largeArc: false, sweep: true, x: 14, y: 17 },
      { type: "close" },
      { type: "move", x: 45, y: 10 },
      { type: "line", x: 50, y: 12 },
      { type: "line", x: 45, y: 16 },
      { type: "close" }
    ] },
    { start: [55, 3], commands: [{ type: "line", x: 60, y: 3 }, { type: "line", x: 56, y: 8 }, { type: "close" }] }
  ] as const;
  document.addPage({ width: 100, height: 100 }).drawPath({
    boundary: { x: 1, y: 1, width: 65, height: 40 },
    commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 65, y: 40 }],
    actions: [{ type: "goto-attachment", attachment, newWindow: false, region }]
  });

  const bytes = await document.save();
  const xml = readEntry(unzipSync(bytes), "Doc_0/Pages/Page_0/Content.xml");
  expect(xml).toMatch(/<ofd:Region>\s*<ofd:Area Start="1 2">/u);
  expect(xml).toContain('EllipseSize="12 8"');
  expect(xml.indexOf("</ofd:Region>")).toBeLessThan(xml.indexOf("<ofd:GotoA"));
  const source = openOFDSource(bytes);
  expect(readOFDScene(source).pages[0]?.graphics[0]?.clickActions).toEqual([
    { type: "goto-attachment", documentPath: source.pages[0]?.documentPath, attachmentId: source.attachments[0]?.id, newWindow: false, region }
  ]);
  expect(source.save()).toEqual(bytes);
  const entries = unzipSync(bytes);
  const entry = "Doc_0/Pages/Page_0/Content.xml";
  entries[entry] = strToU8(xml.replace('Start="1 2"', 'Start="broken"'));
  const invalid = openOFDSource(zipSync(entries));
  const preview = readOFDScene(invalid);
  expect(preview.pages[0]?.graphics[0]).toMatchObject({ kind: "path" });
  expect(preview.pages[0]?.graphics[0]?.clickActions).toBeUndefined();
  expect(preview.diagnostics).toContainEqual(expect.objectContaining({ pagePath: entry }));
}

/** Verifies invalid authored geometry never becomes an unrestricted action. */
function testRegionValidation(): void {
  const document = OFDDocument.create();
  document.addPage({ width: 20, height: 20 }).drawPath({
    boundary: { x: 0, y: 0, width: 8, height: 8 },
    commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 8, y: 8 }],
    actions: [
      { type: "uri", uri: "https://example.test", region: [] },
      { type: "uri", uri: "https://example.test", region: [
        { start: [0, Number.NaN], commands: [{ type: "line", x: 3, y: 2 }] }
      ] }
    ]
  });
  expect(document.validate().filter(issue => issue.code === "invalid-action")).toHaveLength(2);
}

/**
 * Verifies every supported target and its owning XML action context.
 *
 * @returns Promise resolved after package assertions complete.
 */
async function testActionSerialization(): Promise<void> {
  const document = OFDDocument.create();
  const font = document.embedFont(fontBytes, { fontName: "Fixture Sans" });
  const attachment = document.addAttachment(Uint8Array.of(1, 2, 3), {
    name: "fixture.txt",
    format: "text/plain"
  });
  const firstPage = document.addPage({ width: 100, height: 100 });
  const secondPage = document.addPage({ width: 100, height: 100 });
  document.addBookmark({
    name: "target-bookmark",
    destination: { page: secondPage, left: 4, top: 5 }
  });
  firstPage.addAction({
    type: "goto",
    destination: { page: secondPage, type: "FitR", left: 1, top: 2, right: 50, bottom: 60, zoom: 2 }
  });
  firstPage.drawPath({
    boundary: { x: 1, y: 1, width: 10, height: 10 },
    commands: [
      { type: "move", x: 0, y: 0 },
      { type: "line", x: 10, y: 10 }
    ],
    actions: [
      { type: "uri", uri: "guide.html", base: "https://example.test/ofd/" },
      { type: "goto-attachment", attachment, newWindow: true }
    ]
  });
  secondPage.drawText("书签", {
    boundary: { x: 2, y: 2, width: 10, height: 5 },
    font,
    size: 4,
    codes: [{ text: "书签", x: 0, y: 4, deltaX: [4] }],
    actions: [{ type: "goto-bookmark", bookmark: "target-bookmark" }]
  });
  document.addOutline({
    title: "Action outline",
    actions: [{ type: "uri", uri: "https://example.test/outline" }]
  });

  const entries = unzipSync(await document.save({ verify: false }));
  const documentXml = readEntry(entries, "Doc_0/Document.xml");
  const firstPageXml = readEntry(entries, "Doc_0/Pages/Page_0/Content.xml");
  const secondPageXml = readEntry(entries, "Doc_0/Pages/Page_1/Content.xml");
  const targetPageId = readAttribute(documentXml, "ofd:Page", "ID", 1);
  const attachmentId = readAttribute(
    readEntry(entries, "Doc_0/Attachments.xml"),
    "ofd:Attachment",
    "ID"
  );

  expect(firstPageXml).toContain('<ofd:Action Event="PO">');
  expect(firstPageXml).toContain(`Type="FitR" PageID="${targetPageId}"`);
  expect(firstPageXml).toMatch(/<ofd:Dest Type="FitR" PageID="\d+" Left="1"[^>]* Zoom="2"\/>/u);
  expect(firstPageXml).not.toContain("<ofd:Left>");
  expect(firstPageXml).toContain('<ofd:Action Event="CLICK">');
  expect(firstPageXml).toContain('URI="guide.html" Base="https://example.test/ofd/"');
  expect(firstPageXml).toContain(`AttachID="${attachmentId}" NewWindow="true"`);
  // Attachment@ID is xs:ID: an NCName, never a bare number.
  expect(attachmentId).toMatch(/^[A-Za-z_][\w.-]*$/u);
  // A jump to a declared bookmark is written as the bookmark's destination, which every reader resolves.
  expect(secondPageXml).toMatch(/<ofd:Goto>\s*<ofd:Dest Type="XYZ" PageID="\d+" Left="4" Top="5"\/>\s*<\/ofd:Goto>/u);
  expect(secondPageXml).not.toContain("<ofd:Bookmark ");
  // CT_GraphicUnit puts Actions before Clips, paint and data.
  expect(firstPageXml).toMatch(/<ofd:PathObject\b[^>]*>\s*<ofd:Actions>/u);
  expect(secondPageXml).toMatch(/<ofd:TextObject\b[^>]*>\s*<ofd:Actions>/u);
  expect(documentXml).toContain('URI="https://example.test/outline"');
  assertXmlEntriesParse(entries);
}

/**
 * Verifies foreign and missing action targets are rejected before serialization.
 *
 * @returns Void because validation is synchronous.
 */
function testActionValidation(): void {
  const foreign = OFDDocument.create();
  const foreignPage = foreign.addPage({ width: 100, height: 100 });
  const foreignAttachment = foreign.addAttachment(Uint8Array.of(1), {
    name: "foreign.bin"
  });
  const document = OFDDocument.create();
  const page = document.addPage({ width: 100, height: 100 });
  page.addAction({ type: "goto", destination: { page: foreignPage } });
  page.addAction({ type: "goto-bookmark", bookmark: "missing" });
  // FitR targets the rectangle Left, Top, Right, Bottom; one without Right and Bottom is incomplete.
  page.addAction({ type: "goto", destination: { page, type: "FitR", left: 1, top: 2 } });
  document.addBookmark({ name: "area", destination: { page, type: "FitR", left: 1, top: 2, right: 3 } });
  page.drawPath({
    boundary: { x: 1, y: 1, width: 10, height: 10 },
    commands: [{ type: "move", x: 0, y: 0 }],
    actions: [
      { type: "uri", uri: "" },
      { type: "goto-attachment", attachment: foreignAttachment }
    ]
  });

  expect(document.validate().map((issue) => issue.code).sort()).toEqual([
    "foreign-page",
    "foreign-resource",
    "invalid-action",
    "invalid-action",
    "invalid-destination",
    "invalid-destination"
  ]);
}

/**
 * Verifies document-open actions own the `DO` event and reject raw context
 * fields or unsupported target kinds.
 *
 * @returns Promise resolved after package assertions complete.
 */
async function testDocumentOpenActions(): Promise<void> {
  const foreign = OFDDocument.create();
  const foreignPage = foreign.addPage({ width: 100, height: 100 });
  const document = OFDDocument.create();
  const page = document.addPage({ width: 100, height: 100 });
  document.addBookmark({ name: "target", destination: { page } });
  document.setPermissions({ edit: false });
  document.setOpenActions([
    { type: "goto", destination: { page, type: "Fit" } },
    { type: "goto-bookmark", bookmark: "target" }
  ]);
  document.setViewerPreferences({ zoomMode: "FitWidth" });

  const entries = unzipSync(await document.save({ verify: false }));
  const xml = readEntry(entries, "Doc_0/Document.xml");
  expect(xml).toContain('<ofd:Action Event="DO">');
  expect(xml).toContain('<ofd:Dest Type="Fit" PageID="1"/>');
  expect(xml).toMatch(/<ofd:Action Event="DO">\s*<ofd:Goto>\s*<ofd:Dest Type="XYZ" PageID="\d+"\/>/u);
  expect(xml.indexOf("<ofd:Permissions>")).toBeLessThan(xml.indexOf("<ofd:Actions>"));
  expect(xml.indexOf("<ofd:Actions>")).toBeLessThan(xml.indexOf("<ofd:VPreferences>"));

  const invalid = OFDDocument.create();
  invalid.addPage({ width: 100, height: 100 });
  invalid.setOpenActions([
    { type: "goto", destination: { page: foreignPage } },
    { type: "goto-bookmark", bookmark: "missing" }
  ]);
  expect(invalid.validate().map((issue) => issue.code)).toEqual([
    "foreign-page",
    "invalid-action"
  ]);
  expect(() => document.setOpenActions([{
    type: "goto",
    destination: { page },
    event: "PO"
  } as unknown as OFDDocumentOpenAction])).toThrow("cannot set event");
  expect(() => document.setOpenActions([{
    type: "uri",
    uri: "https://example.test"
  } as unknown as OFDDocumentOpenAction])).toThrow("only goto, goto-bookmark, sound and movie");
}

/**
 * Reads one UTF-8 package entry.
 *
 * @param entries - Unzipped OFD package entries.
 * @param path - Required package path.
 * @returns Decoded entry text.
 */
function readEntry(entries: Record<string, Uint8Array>, path: string): string {
  const entry = entries[path];
  if (!entry) throw new Error(`Missing OFD package entry: ${path}`);
  return strFromU8(entry);
}

/**
 * Reads an attribute from a selected occurrence of one XML element.
 *
 * @param xml - XML source text.
 * @param element - Qualified element name.
 * @param attribute - Required attribute name.
 * @param occurrence - Zero-based matching element occurrence.
 * @returns Attribute value.
 */
function readAttribute(
  xml: string,
  element: string,
  attribute: string,
  occurrence = 0
): string {
  const matches = [...xml.matchAll(new RegExp(
    `<${element}[^>]*\\b${attribute}="([^"]+)"`,
    "gu"
  ))];
  const value = matches[occurrence]?.[1];
  if (!value) throw new Error(`Missing ${attribute} on ${element}.`);
  return value;
}

/**
 * Parses every XML entry through an independent XML parser.
 *
 * @param entries - Unzipped OFD package entries.
 */
function assertXmlEntriesParse(entries: Record<string, Uint8Array>): void {
  for (const [path, entry] of Object.entries(entries)) {
    if (!path.endsWith(".xml")) continue;
    expect(() => parser.parse(strFromU8(entry)), path).not.toThrow();
  }
}
