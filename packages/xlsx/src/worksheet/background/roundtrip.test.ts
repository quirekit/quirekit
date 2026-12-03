import { openWorkbook, parseWorkbookRange, type WorkbookRasterAsset, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";
import { contentTypeNs, packageRelationshipNs, relationshipNs } from "../../opc/xml";

const asset: WorkbookRasterAsset = { id: "tile", mimeType: "image/png",
  data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT4sAAAAASUVORK5CYII=" };
const initial: WorkbookSnapshot = { version: 1, revision: 0, id: "ledger", name: "Ledger",
  sheets: [{ id: "orders", name: "Orders", cells: [{ row: 0, column: 0, input: { kind: "value", value: 42 } }] },
    { id: "totals", name: "Totals", cells: [] }] };
const sheetPath = "xl/worksheets/sheet1.xml";
const mediaPath = "xl/media/producer.png";

/** @returns Independent native worksheet picture using a relative relationship and a standard MIME declaration. */
function producer(): Uint8Array {
  const parts = unzipSync(createXlsx(initial));
  parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!).replace("</worksheet>", `<picture xmlns:r="${relationshipNs}" r:id="rId7"/></worksheet>`));
  parts["xl/worksheets/_rels/sheet1.xml.rels"] = strToU8(`<Relationships xmlns="${packageRelationshipNs}"><Relationship Id="rId7" Type="${relationshipNs}/image" Target="../media/producer.png"/></Relationships>`);
  const manifest = "[Content_Types].xml";
  parts[manifest] = strToU8(strFromU8(parts[manifest]!).replace("</Types>", `<Override xmlns="${contentTypeNs}" PartName="/${mediaPath}" ContentType="image/png"/></Types>`));
  parts[mediaPath] = Uint8Array.from(atob(asset.data), code => code.charCodeAt(0));
  return zipSync(parts);
}

/** @param book - Current workbook. @param id - Worksheet target. @param name - Command.
 * @param params - Authoring details. @returns Result of the native edit. */
function edit(book: WorkbookSession, id: string, name: string, params: unknown) {
  const candidate = book.prepare({ operationId: name + book.revision, baseRevision: book.revision,
    commands: [{ name, target: parseWorkbookRange(id, "A1"), params }] });
  return book.commit(candidate.id);
}

it("preserves a native background, reuses its part on a copy, and removes it after the final reference", async () => {
  const original = producer();
  const file = openXlsx("Ledger", original);
  const [first, second] = file.snapshot.sheets;
  expect(file.restrictions).toEqual([]);
  expect(first?.view?.backgroundAssetId).toBe(file.snapshot.imageAssets?.[0]?.id);
  expect(openXlsx("Second replica", original).snapshot.imageAssets).toEqual(file.snapshot.imageAssets);
  expect(second?.view?.backgroundAssetId).toBeUndefined();
  expect(file.write(file.snapshot)).toEqual(original);

  const book = await openWorkbook(file.snapshot);
  try {
    const copy = "00000000-0000-4000-8000-000000000001";
    await edit(book, first!.id, "duplicateWorksheet", { name: "Copy", newSheetId: copy });
    await edit(book, first!.id, "setWorksheetBackground", { assetId: null });
    const saved = file.write(book.snapshot()), parts = unzipSync(saved);
    const reopened = openXlsx("Copy", saved);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.sheets.map(sheet => [sheet.name, Boolean(sheet.view?.backgroundAssetId)]))
      .toEqual([["Orders", false], ["Copy", true], ["Totals", false]]);
    expect(parts[mediaPath]).toEqual(unzipSync(original)[mediaPath]);
    expect(parts["xl/worksheets/sheet2.xml"]).toEqual(unzipSync(original)["xl/worksheets/sheet2.xml"]);
    await edit(book, copy, "setWorksheetBackground", { assetId: null });
    expect(unzipSync(file.write(book.snapshot()))[mediaPath]).toBeUndefined();
    await book.undo("restore-copy-background");
    expect(unzipSync(file.write(book.snapshot()))[mediaPath]).toBeDefined();
  } finally { await book.close(); }
});

it("writes fresh backgrounds as native per-sheet pictures referring to one shared raster", async () => {
  const workbook = await openWorkbook(initial);
  try {
    await edit(workbook, "orders", "setWorksheetBackground", { assetId: asset.id, imageAssets: [asset] });
    await edit(workbook, "totals", "setWorksheetBackground", { assetId: asset.id });
    const bytes = createXlsx(workbook.snapshot());
    const parts = unzipSync(bytes);
    expect(Object.keys(parts).filter(name => name.startsWith("xl/media/"))).toHaveLength(1);
    expect(strFromU8(parts[sheetPath]!)).toMatch(/<picture\b[^>]+r:id=/u);
    const reopened = openXlsx("Reopened", bytes);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.imageAssets).toMatchObject([{ mimeType: asset.mimeType, data: asset.data }]);
    expect(reopened.snapshot.sheets.map(sheet => sheet.view?.backgroundAssetId)).toEqual(Array(2).fill(reopened.snapshot.imageAssets?.[0]?.id));
  } finally { await workbook.close(); }
});
