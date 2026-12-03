import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const path = "xl/worksheets/sheet1.xml";
const workbookPath = "xl/workbook.xml";
const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "advanced", name: "Ledger", sheets: [{ id: "orders", name: "Orders", cells: [
  ["ID", "Amount", null, "Amount"], ["0007", 20, null, ">=20"], ["0008", 5], ["0007", 20], ["0009", 30]
].flatMap((row, index) => row.flatMap((value, column) => value === null ? [] : [
  { row: index, column, input: { kind: "value" as const, value } }
])) }] };

it("writes native advanced-filter names and retains the row mask and manual hiding through clear and reopen", async () => {
  const file = openXlsx("Orders", createXlsx(seed));
  const id = file.snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  const target = parseWorkbookRange(id, "A1:B5");
  try {
    await workbook.commit(workbook.prepare({ operationId: "advanced-with-layout", baseRevision: 0, commands: [
      { name: "setWorksheetDimension", target: parseWorkbookRange(id, "C3"), params: { axis: "row", hidden: true } },
      { name: "setAdvancedWorksheetFilter", target, params: { criteria: "D1:D2", uniqueOnly: true } }
    ] }).id);
    const bytes = file.write(workbook.snapshot());
    const parts = unzipSync(bytes);
    const xml = strFromU8(parts[path]!);
    expect(xml).toContain('filterMode="1"');
    expect(xml).not.toContain("<autoFilter");
    expect(xml).toMatch(/<row r="3"[^>]*hidden="1"/u);
    expect(xml).toMatch(/<row r="4"[^>]*hidden="1"/u);
    expect(strFromU8(parts[workbookPath]!)).toContain('name="_xlnm.Criteria" localSheetId="0">\'Orders\'!$D$1:$D$2');
    const saved = openXlsx("Filtered", bytes);
    expect(saved.restrictions).toEqual([]);
    expect(saved.snapshot.sheets[0]?.autoFilter).toMatchObject({ range: target, hiddenRows: [2, 3],
      advanced: { criteria: parseWorkbookRange(id, "D1:D2"), uniqueOnly: true } });
    expect(saved.appearance.sheets.get(id)?.rows.get(2)?.hidden).toBe(true);
    expect(saved.appearance.sheets.get(id)?.rows.get(3)?.hidden).toBe(false);

    const reopened = await openWorkbook(saved.snapshot, { appearance: saved.appearance });
    try {
      await reopened.commit(reopened.prepare({ operationId: "clear-advanced", baseRevision: 0,
        commands: [{ name: "clearWorksheetFilter", target, params: {} }] }).id);
      const cleared = saved.write(reopened.snapshot());
      expect(strFromU8(unzipSync(cleared)[workbookPath]!)).not.toContain("_xlnm.Criteria");
      const restored = openXlsx("Cleared", cleared);
      expect(restored.snapshot.sheets[0]?.autoFilter).toBeUndefined();
      expect([...restored.appearance.sheets.get(id)!.rows].filter(([, row]) => row.hidden).map(([index]) => index)).toEqual([2]);
    } finally { await reopened.close(); }

    // A third-party save can change the native hidden flags or discard the ownership extension.
    parts[path] = strToU8(xml.replace(/(<row r="4"[^>]*?) hidden="1"/u, "$1"));
    const changed = zipSync(parts);
    const uncertain = openXlsx("Conflicting provenance", changed);
    expect(uncertain.restrictions).toContain("高级筛选的隐藏行归属无法核实");
    expect(uncertain.write(uncertain.snapshot)).toEqual(changed);
  } finally { await workbook.close(); }
});
