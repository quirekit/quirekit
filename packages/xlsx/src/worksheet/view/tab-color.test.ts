import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";
import { child, parsePart, rootOf, spreadNs } from "../../opc/xml";

const snapshot: WorkbookSnapshot = { version: 1, revision: 0, id: "tabs", name: "Tabs", sheets: [
  { id: "plain", name: "Plain", cells: [], tabColor: "#01A2B3" },
  { id: "theme", name: "Theme", cells: [{ row: 0, column: 0, input: { kind: "value", value: 10 } }] },
  { id: "indexed", name: "Indexed", cells: [] }
] };

/** @param bytes - XML bytes from a native worksheet. @returns The direct native properties. */
function properties(bytes: Uint8Array) {
  return child(rootOf(parsePart(bytes, "worksheet.xml"), spreadNs, "worksheet"), "sheetPr");
}

it("round-trips original worksheet tab color variants and updates only the authored node", async () => {
  const parts = unzipSync(createXlsx(snapshot));
  const theme = "xl/worksheets/sheet2.xml", indexed = "xl/worksheets/sheet3.xml";
  parts[theme] = strToU8(strFromU8(parts[theme]!).replace("<sheetFormatPr",
    '<sheetPr codeName="Keep"><tabColor theme="4" tint="0.5"/><outlinePr summaryRight="0"/></sheetPr><sheetFormatPr'));
  parts[indexed] = strToU8(strFromU8(parts[indexed]!).replace("<sheetFormatPr", '<sheetPr><tabColor indexed="2"/></sheetPr><sheetFormatPr'));
  const sourceBytes = zipSync(parts);
  const source = openXlsx("Tabs", sourceBytes);
  expect(source.snapshot.sheets.map(sheet => sheet.tabColor)).toEqual(["#01A2B3", "#A7C0DE", "#FF0000"]);
  expect(source.write(source.snapshot)).toEqual(sourceBytes);

  const workbook = await openWorkbook(source.snapshot);
  try {
    const [first, second] = workbook.worksheets();
    await workbook.commit(workbook.prepare({ operationId: "change-native-colors", baseRevision: 0, commands: [
      { name: "setWorksheetTabColor", target: parseWorkbookRange(first!.id, "A1"), params: { color: null } },
      { name: "setWorksheetTabColor", target: parseWorkbookRange(second!.id, "A1"), params: { color: "#5742C2" } }
    ] }).id);
    const saved = source.write(workbook.snapshot());
    const written = unzipSync(saved);
    const sheetPr = properties(written[theme]!)!;
    expect(sheetPr.getAttribute("codeName")).toBe("Keep");
    expect(sheetPr.firstChild).toBe(child(sheetPr, "tabColor"));
    expect(child(sheetPr, "tabColor")?.getAttribute("rgb")).toBe("FF5742C2");
    expect(child(sheetPr, "tabColor")?.hasAttribute("theme")).toBe(false);
    expect(child(sheetPr, "outlinePr")?.getAttribute("summaryRight")).toBe("0");
    expect(written[indexed]).toEqual(parts[indexed]);
    const reopened = openXlsx("Tabs", saved);
    expect(reopened.snapshot.sheets.map(sheet => sheet.tabColor)).toEqual([undefined, "#5742C2", "#FF0000"]);
    expect(reopened.snapshot.sheets[1]?.cells).toEqual(source.snapshot.sheets[1]?.cells);
  } finally { await workbook.close(); }
});
