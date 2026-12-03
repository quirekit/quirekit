import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../index";

const target = parseWorkbookRange("report", "B2:D2");
const seed: WorkbookSnapshot = { version: 1, id: "book", revision: 0, name: "报表", sheets: [{
  id: "report", name: "Report", cells: [{ row: 1, column: 1, input: { kind: "value", value: "报告标题" } }],
  formats: [{ row: 1, column: 3, format: { background: "#DFE9F2" } }], merges: [target]
}, { id: "notes", name: "Notes", cells: [] }] };
const reportPath = "xl/worksheets/sheet1.xml";

it("preserves native merged input and styled covered cells while moving and splitting the range", async () => {
  const bytes = createXlsx(seed);
  const native = unzipSync(bytes);
  expect(strFromU8(native[reportPath]!)).toContain('<mergeCells count="1"><mergeCell ref="B2:D2"/></mergeCells>');
  const file = openXlsx("报表", bytes);
  expect(file.restrictions).toEqual([]);
  expect(file.write(file.snapshot)).toEqual(bytes);
  const session = await openWorkbook(file.snapshot, { appearance: file.appearance, axisRestrictions: file.axisRestrictions });
  try {
    const sheetId = session.worksheets()[0]!.id;
    const moved = session.prepare({ operationId: "insert", baseRevision: session.revision,
      commands: [{ name: "insertColumns", target: parseWorkbookRange(sheetId, "C1"), params: {} }] });
    await session.commit(moved.id);
    const saved = file.write(session.snapshot());
    const after = openXlsx("报表", saved);
    expect(after.restrictions).toEqual([]);
    expect(after.snapshot.sheets[0]!.merges).toEqual([parseWorkbookRange(sheetId, "B2:E2")]);
    expect(after.appearance.sheets.get(sheetId)?.cellStyles[1]?.[4]).toBeGreaterThan(0);
    expect(unzipSync(saved)["xl/worksheets/sheet2.xml"]).toEqual(native["xl/worksheets/sheet2.xml"]);

    const split = session.prepare({ operationId: "split", baseRevision: session.revision,
      commands: [{ name: "unmergeCells", target: parseWorkbookRange(sheetId, "D2"), params: {} }] });
    await session.commit(split.id);
    const output = file.write(session.snapshot());
    const reopened = openXlsx("报表", output);
    expect(reopened.restrictions).toEqual([]);
    expect(strFromU8(unzipSync(output)[reportPath]!)).not.toContain("mergeCells");
    expect(reopened.snapshot.sheets[0]!.cells).toEqual(seed.sheets[0]!.cells);
  } finally { await session.close(); }
});

it("keeps malformed merge containers and covered cell inputs in the downloaded source", () => {
  const parts = unzipSync(createXlsx(seed));
  const source = strFromU8(parts[reportPath]!);
  const variants = [
    source.replace('count="1"><mergeCell ref="B2:D2"/>', 'count="2"><mergeCell ref="B2:D2"/><mergeCell ref="C2:C3"/>'),
    source.replace('ref="B2:D2"', 'ref="B2:D2" custom="position"'),
    source.replace("</row>", '<c r="C2"><v>55</v></c></row>')
  ];
  for (const worksheet of variants) {
    const bytes = zipSync({ ...parts, [reportPath]: strToU8(worksheet) });
    const file = openXlsx("报表", bytes);
    expect(file.restrictions).toContain("合并单元格");
    expect(file.write(file.snapshot)).toEqual(bytes);
  }
});
