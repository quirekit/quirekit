import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const id = "text-columns";
const sheetPath = "xl/worksheets/sheet1.xml";
const relsPath = "xl/worksheets/_rels/sheet1.xml.rels";
const range = (sheetId: string, address: string) => parseWorkbookRange(sheetId, address);
const snapshot: WorkbookSnapshot = {
  version: 1, revision: 0, id, name: "Text columns", sheets: [{ id, name: "Contacts", cells: [
    { row: 1, column: 0, input: { kind: "value", value: "probe+sheet@example.test" } },
    { row: 1, column: 1, input: { kind: "value", value: "example.test/path?x=2&y=3" } },
    { row: 1, column: 2, input: { kind: "value", value: "+8619900000000" } },
    { row: 1, column: 3, input: { kind: "value", value: "110000200001019996" } },
    { row: 1, column: 4, input: { kind: "value", value: 40 } }
  ], validations: [
    { range: range(id, "A2:A1048576"), definition: { type: "email" } },
    { range: range(id, "B2:B1048576"), definition: { type: "url" } },
    { range: range(id, "C2:C1048576"), definition: { type: "mobile" } },
    { range: range(id, "D2:D1048576"), definition: { type: "citizenId" } }
  ] }]
};

/** @param session - Live workbook. @param name - Canonical command. @param at - Its worksheet range.
 * @param params - Command parameters. @returns Its publication receipt. */
async function commit(session: WorkbookSession, name: string, at: ReturnType<typeof range>, params: unknown) {
  return session.commit(session.prepare({ operationId: name + session.revision, baseRevision: session.revision,
    commands: [{ name, target: at, params }] }).id);
}

it("exports typed text and native links with a separate chart in the same worksheet", async () => {
  const workbook = await openWorkbook(snapshot);
  try {
    await commit(workbook, "createChart", range(id, "E4"), {
      type: "column", binding: { categories: { sheetId: id, range: "A2" }, series: [{ values: { sheetId: id, range: "E2" } }] }
    });
    const bytes = createXlsx(workbook.snapshot());
    const raw = unzipSync(bytes), xml = strFromU8(raw[sheetPath]!);
    const relations = strFromU8(raw[relsPath]!);
    for (const marker of ["Email", "Web", "Tel", "ID"]) expect(xml).toContain('IF(TRUE,TRUE,"' + marker + '")');
    expect(xml).toContain('sqref="D2:D1048576"');
    expect(xml).toContain("110000200001019996");
    expect(xml.match(/<c /gu)).toHaveLength(5);
    expect(relations).toContain('Target="mailto:probe%2Bsheet@example.test"');
    expect(relations).toContain('Target="https://example.test/path?x=2&amp;y=3"');
    expect(relations).toContain("/drawing");

    const source = openXlsx("Text columns", bytes);
    const sid = source.snapshot.sheets[0]!.id;
    expect(source.restrictions).toEqual([]);
    expect(source.axisRestrictions.size).toBe(0);
    expect(source.sortRestrictions.size).toBe(0);
    expect(source.snapshot.charts).toHaveLength(1);
    expect(source.snapshot.sheets[0]?.validations?.map(rule => rule.definition.type)).toEqual(["email", "url", "mobile", "citizenId"]);
    expect(source.snapshot.sheets[0]?.cells).toEqual(snapshot.sheets[0]?.cells);
    expect(source.write(source.snapshot)).toEqual(bytes);
    const next = await openWorkbook(source.snapshot, { appearance: source.appearance });
    try {
      await commit(next, "insertRows", range(sid, "A2"), {});
      const moved = unzipSync(source.write(next.snapshot()));
      expect(strFromU8(moved[sheetPath]!)).toContain('ref="A3"');
      expect(strFromU8(moved[sheetPath]!)).toContain('sqref="A3:A1048576"');

      const copy = "00000000-0000-4000-8000-000000000042";
      await commit(next, "duplicateWorksheet", range(sid, "A1"), { name: "Contacts copy", newSheetId: copy });
      await commit(next, "clearDataValidation", range(sid, "B3:B1048576"), {});
      const updated = source.write(next.snapshot());
      const files = unzipSync(updated);
      expect(strFromU8(files[relsPath]!)).not.toContain("https://example.test");
      expect(strFromU8(files[relsPath]!)).toContain("/drawing");
      expect(strFromU8(files["xl/worksheets/_rels/sheet2.xml.rels"]!)).toContain("https://example.test");
      expect(openXlsx("Text columns", updated).restrictions).toEqual([]);

      const originalChart = next.charts().find(chart => chart.anchor.sheetId === sid)!;
      await commit(next, "deleteChart", range(sid, "A1"), { id: originalChart.id });
      const after = unzipSync(source.write(next.snapshot()));
      expect(strFromU8(after[relsPath]!)).toContain("mailto:");
      expect(strFromU8(after[relsPath]!)).not.toContain("/drawing");
    } finally { await next.close(); }
  } finally { await workbook.close(); }
});

it("imports an independent native destination and retains an opaque file link byte for byte", () => {
  const parts = unzipSync(createXlsx(snapshot));
  const relations = strFromU8(parts[relsPath]!);
  parts[relsPath] = strToU8(relations.replace("https://example.test", "https://separate.example.test"));
  const bytes = zipSync(parts);
  const source = openXlsx("Independent links", bytes);
  expect(source.restrictions).toEqual([]);
  expect(source.snapshot.sheets[0]?.hyperlinks).toEqual([{
    row: 1, column: 1, hyperlink: {
      display: "example.test/path?x=2&y=3",
      target: { kind: "external", href: "https://separate.example.test/path?x=2&y=3" }
    }
  }]);
  expect(source.snapshot.sheets[0]?.validations?.[1]?.definition.type).toBe("url");
  expect(source.write(source.snapshot)).toEqual(bytes);

  parts[relsPath] = strToU8(relations.replace("https://example.test", "file:///external/ledger.xlsx"));
  const opaque = zipSync(parts);
  const retained = openXlsx("Opaque link", opaque);
  expect(retained.restrictions).toContain("未支持的原生超链接");
  expect(retained.write(retained.snapshot)).toEqual(opaque);
});

it("round-trips authored hyperlinks, moves their targets and drops only their own relationships", async () => {
  const reports = "reports";
  const previousName = "Lin's Report";
  const workspace = await openWorkbook({ ...snapshot, sheets: [...snapshot.sheets, { id: reports, name: previousName, cells: [] }] });
  try {
    await commit(workspace, "setCellHyperlink", range(id, "E2"), {
      target: { kind: "external", href: "https://example.test/doc?x=1&y=2#total" }, tooltip: "Notes & totals"
    });
    await commit(workspace, "setCellHyperlink", range(id, "F3"), {
      target: { kind: "worksheet", sheetId: reports, range: "$B$2:$C$3" }, text: "Open report"
    });
    const bytes = createXlsx(workspace.snapshot()), parts = unzipSync(bytes);
    const native = strFromU8(parts[sheetPath]!);
    expect(native).toContain(`location="'Lin''s Report'!B2:C3"`);
    expect(native).toContain('tooltip="Notes &amp; totals"');
    expect(strFromU8(parts[relsPath]!)).toContain('Target="https://example.test/doc?x=1&amp;y=2#total"');
    const file = openXlsx("Authored links", bytes);
    expect(file.restrictions).toEqual([]);
    const [owner, report] = file.snapshot.sheets;
    const editor = await openWorkbook(file.snapshot, { appearance: file.appearance });
    try {
      const destination = { sheetId: owner!.id, row: 2, column: 5 };
      expect(editor.readHyperlink(destination)).toEqual({ target: { kind: "worksheet", range: range(report!.id, "B2:C3") } });
      expect(editor.readCell({ sheetId: owner!.id, row: 1, column: 4 })).toMatchObject({
        input: { kind: "value", value: 40 },
        hyperlink: { target: { kind: "external", href: "https://example.test/doc?x=1&y=2#total" }, tooltip: "Notes & totals" }
      });
      await commit(editor, "renameWorksheet", range(report!.id, "A1"), { name: "汇总" });
      await commit(editor, "insertRows", range(report!.id, "A1"), {});
      await commit(editor, "removeCellHyperlink", range(owner!.id, "E2"), {});
      const changed = file.write(editor.snapshot()), next = unzipSync(changed);
      expect(strFromU8(next[sheetPath]!)).toContain('location="汇总!B3:C4"');
      expect(strFromU8(next[relsPath]!)).not.toContain("/doc");
      expect(strFromU8(next[relsPath]!)).toContain("mailto:");
      const decoded = openXlsx("Moved link", changed);
      expect(decoded.snapshot.sheets[0]?.hyperlinks).toHaveLength(1);
      expect(decoded.snapshot.sheets[0]?.cells.find(cell => cell.row === 1 && cell.column === 4)?.input).toEqual({ kind: "value", value: 40 });
    } finally { await editor.close(); }
  } finally { await workspace.close(); }
});

it("removes an empty relationship part even when its source used indentation", async () => {
  const parts = unzipSync(createXlsx(snapshot));
  parts[relsPath] = strToU8(strFromU8(parts[relsPath]!).replaceAll("><", ">\n<"));
  const file = openXlsx("Indented links", zipSync(parts));
  const sid = file.snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(file.snapshot);
  try {
    await commit(workbook, "clearDataValidation", range(sid, "A2:B1048576"), {});
    const bytes = file.write(workbook.snapshot());
    expect(unzipSync(bytes)[relsPath]).toBeUndefined();
    expect(openXlsx("Indented links", bytes).restrictions).toEqual([]);
  } finally { await workbook.close(); }
});

it("writes native workbook and worksheet name locations and updates them without editing link cells", async () => {
  const report = "report";
  const workbook = await openWorkbook({ ...snapshot, sheets: [...snapshot.sheets, { id: report, name: "Quarterly Report", cells: [] }] });
  let bytes: Uint8Array;
  try {
    await commit(workbook, "defineWorkbookName", range(report, "B2:B4"), { id: "global-amounts", name: "Amounts" });
    await commit(workbook, "defineWorkbookName", range(report, "D2:D4"), { id: "local-amounts", name: "Amounts", scopeSheetId: report });
    await commit(workbook, "setCellHyperlink", range(id, "G2"), { target: { kind: "definedName", nameId: "global-amounts" } });
    await commit(workbook, "setCellHyperlink", range(id, "G3"), { target: { kind: "definedName", nameId: "local-amounts" } });
    bytes = createXlsx(workbook.snapshot());
  } finally { await workbook.close(); }

  const xml = strFromU8(unzipSync(bytes)[sheetPath]!);
  expect(xml).toContain('ref="G2" location="Amounts"');
  expect(xml).toContain(`ref="G3" location="'Quarterly Report'!Amounts"`);
  const file = openXlsx("Named links", bytes);
  expect(file.restrictions).toEqual([]);
  expect(file.write(file.snapshot)).toEqual(bytes);
  const [owner, destination] = file.snapshot.sheets;
  const globalName = file.snapshot.definedNames?.find(name => !name.scopeSheetId);
  const localName = file.snapshot.definedNames?.find(name => name.scopeSheetId === destination!.id);
  expect(globalName?.target).toEqual({ kind: "range", range: range(destination!.id, "B2:B4") });
  expect(localName?.target).toEqual({ kind: "range", range: range(destination!.id, "D2:D4") });
  expect(owner?.hyperlinks?.map(link => link.hyperlink.target)).toEqual([
    { kind: "definedName", nameId: globalName?.id }, { kind: "definedName", nameId: localName?.id }
  ]);

  const reopen = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    await commit(reopen, "defineWorkbookName", range(destination!.id, "B2:B4"), { id: globalName!.id, name: "UpdatedAmounts" });
    await commit(reopen, "renameWorksheet", range(destination!.id, "A1"), { name: "Lin's Report" });
    const updated = file.write(reopen.snapshot());
    const nextXml = strFromU8(unzipSync(updated)[sheetPath]!);
    expect(nextXml).toContain('ref="G2" location="UpdatedAmounts"');
    expect(nextXml).toContain(`ref="G3" location="'Lin''s Report'!Amounts"`);
    const next = openXlsx("Renamed destinations", updated);
    expect(next.restrictions).toEqual([]);
    expect(next.snapshot.sheets[0]?.cells.filter(cell => cell.column === 6).map(cell => cell.input)).toEqual([
      { kind: "value", value: "Amounts" }, { kind: "value", value: "Amounts" }
    ]);
  } finally { await reopen.close(); }
});
