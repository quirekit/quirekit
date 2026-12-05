import { expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, readWorkbookDashboard, type WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../index";

const snapshot: WorkbookSnapshot = {
  version: 1, revision: 0, id: "dashboard-native-sample", name: "合成金额",
  sheets: [
    { id: "orders", name: "金额", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "应收" } }, { row: 1, column: 0, input: { kind: "value", value: 17 } }
    ] },
    { id: "board", name: "报表", cells: [], dashboard: {
      components: [{ id: "00000000-0000-4000-8000-000000001244", kind: "metric", title: "应收账款", source: { sheetId: "orders", range: "A1:A2" },
        measure: { kind: "field", field: 0, aggregate: "sum" }, width: "half" }]
    } }
  ]
};

it("keeps live dashboard data bindings and writes board-only settings into the native workbook part", async () => {
  const original = createXlsx(snapshot);
  const file = openXlsx("仪表盘", original);
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const [source, target] = workbook.worksheets();
    expect(target?.dashboard?.components[0]).toMatchObject({ source: { sheetId: source!.id, range: "A1:A2" }, width: "half" });
    await workbook.commit(workbook.prepare({ operationId: "edit-dashboard-settings", baseRevision: workbook.revision, commands: [{
      name: "updateDashboard", target: parseWorkbookRange(target!.id, "A1"), params: { title: "应收总览", theme: "jade", backgroundImage: "tide" }
    }] }).id);
    const saved = openXlsx("仪表盘", file.write(workbook.snapshot()));
    expect(saved.restrictions).toEqual([]);
    expect(saved.snapshot.sheets[1]?.dashboard).toMatchObject({ title: "应收总览", theme: "jade", backgroundImage: "tide" });
    const reopened = await openWorkbook(saved.snapshot, { appearance: saved.appearance });
    try {
      const dashboard = reopened.worksheets()[1]!.dashboard!;
      expect(readWorkbookDashboard(dashboard, { read: reopened.readCell })[0]?.data).toEqual({ kind: "metric", value: 17 });
    } finally { await reopened.close(); }
  } finally { await workbook.close(); }
});

it("preserves the original bytes when a newer or malformed dashboard definition cannot be edited", () => {
  const parts = unzipSync(createXlsx(snapshot));
  const path = "xl/workbook.xml";
  const xml = strFromU8(parts[path]!);
  const malformed = xml.replace(/(<qkd:dashboards\b[^>]*>)[\s\S]+?(<\/qkd:dashboards>)/u, "$1{}$2");
  expect(malformed).not.toBe(xml);
  parts[path] = strToU8(malformed);
  const original = zipSync(parts);
  const file = openXlsx("未知仪表盘", original);
  expect(file.restrictions).toContain("仪表盘的配置无法读取");
  expect(file.snapshot.sheets.every(sheet => !sheet.dashboard)).toBe(true);
  expect(file.write(file.snapshot)).toEqual(original);
});
