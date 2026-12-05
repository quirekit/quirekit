import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const first = "00000000-0000-4000-8000-000000000001";
const second = "00000000-0000-4000-8000-000000000002";
const slicerId = "00000000-0000-4000-8000-000000000003";
const viewId = "00000000-0000-4000-8000-000000000004";
const secondView = "00000000-0000-4000-8000-000000000005";
const report = parseWorkbookRange("highlights", "A1");
const frame = parseWorkbookRange("outlook", "E2:G12");

/** @param session - Live document. @param commands - Mutations to publish together. @returns Committed receipt. */
function edit(session: WorkbookSession, ...commands: WorkbookCommandCall[]) {
  return session.commit(session.prepare({ baseRevision: session.revision, operationId: "edit-" + session.revision, commands }).id);
}

/** @returns An XLSX with two ordinary PivotTables and a shared slicer in two worksheets. */
async function fixture(): Promise<Uint8Array> {
  const snapshot: WorkbookSnapshot = { version: 1, id: "slicer", revision: 0, name: "订货", sheets: [
    { id: "orders", name: "订单", cells: [
      ["地区", "状态", "应收"], ["华东", "未结", 250], ["华南", "已结", 1000], ["华东", "已结", 120]
    ].flatMap((line, row) => line.map((value, column) => ({ row, column, input: { kind: "value" as const, value } }))) },
    { id: "highlights", name: "摘要", cells: [] },
    { id: "outlook", name: "明细", cells: [] }
  ] };
  const workbook = await openWorkbook(snapshot);
  const source = { sheetId: "orders", range: "A1:C4" }, values = [{ field: 2, aggregate: "sum" }];
  try {
    await edit(workbook,
      { name: "setPivotTable", target: report, params: { id: first, name: "按地区汇总", source, values, rowFields: [0], columnFields: [], filters: [] } },
      { name: "setPivotTable", target: parseWorkbookRange("outlook", "A1"),
        params: { id: second, name: "按状态汇总", source, values, rowFields: [1], columnFields: [], filters: [] } },
      { name: "setPivotSlicer", target: frame, params: { id: first, field: 1, reports: [second], slicerId, viewId } },
      { name: "setPivotSlicer", target: parseWorkbookRange("highlights", "E2:G12"),
        params: { id: first, field: 1, slicerId, viewId: secondView, caption: "订单状态" } },
      { name: "setPivotFieldSettings", target: report, params: { id: first, field: 1, filter: { kind: "members", mode: "include", items: ["未结"] } } });
    return createXlsx(workbook.snapshot());
  } finally { await workbook.close(); }
}

it("reopens, refreshes and removes native slicer views linked to reports on different worksheets", async () => {
  const bytes = await fixture();
  expect(strFromU8(unzipSync(bytes)["xl/workbook.xml"]!)).toContain('<definedName name="SlicerCache_00000000000040008000000000000003">#N/A</definedName>');
  const file = openXlsx("Slicer", bytes);
  expect(file.restrictions).toEqual([]);
  expect(file.snapshot.definedNames).toBeUndefined();
  expect(file.write(file.snapshot)).toEqual(bytes);
  const workbook = await openWorkbook(file.snapshot);
  try {
    const [primary, connected] = workbook.pivotTables();
    const group = primary!.slicers![0]!;
    expect(group).toMatchObject({ id: slicerId, field: 1, reports: [primary!.id, connected!.id] });
    expect(group.views.map(view => view.id).sort()).toEqual([viewId, secondView]);
    for (const table of [primary!, connected!]) {
      expect(table.fieldSettings?.[0]?.filter).toEqual({ kind: "members", mode: "include", items: ["未结"] });
    }
    const control = group.views.find(view => view.id === viewId)!;
    await edit(workbook, { name: "moveColumns", target: parseWorkbookRange(control.anchor.sheetId, "E1:G1"), params: { destination: 9 } });
    const relocated = openXlsx("Relocated", file.write(workbook.snapshot()));
    expect(relocated.restrictions).toEqual([]);
    const reopenedTables = relocated.snapshot.pivotTables!;
    expect(reopenedTables[0]?.slicers?.[0]).toMatchObject({ id: slicerId, reports: reopenedTables.map(({ id }) => id),
      views: expect.arrayContaining([{ ...control, anchor: { sheetId: reopenedTables[1]!.output.sheetId,
        from: { ...control.anchor.from, column: 8 }, to: { ...control.anchor.to, column: 11 } } }]) });
    await workbook.undo("restore-slicer-placement");
    expect(workbook.pivotTables()[0]?.slicers?.[0]?.views).toEqual(group.views);
    await edit(workbook, { name: "setCells", target: parseWorkbookRange(primary!.source.sheetId, "C2"), params: { cells: [[{ kind: "value", value: 260 }]] } },
      { name: "refreshPivotTable", target: connected!.output, params: { id: connected!.id } });
    for (const { output } of workbook.pivotTables()) {
      expect(workbook.readCell({ sheetId: output.sheetId, row: output.endRow, column: output.endColumn }).result).toEqual({ status: "value", value: 260 });
    }
    for (const view of group.views) {
      await edit(workbook, { name: "deletePivotSlicer", target: parseWorkbookRange(view.anchor.sheetId, "E2"),
        params: { id: primary!.id, slicerId: group.id, viewId: view.id } });
    }
    const updated = file.write(workbook.snapshot());
    expect(Object.keys(unzipSync(updated)).filter(path => /(?:slicers|slicerCaches|drawings)\//u.test(path))).toEqual([]);
    expect(strFromU8(unzipSync(updated)["xl/workbook.xml"]!)).not.toContain("SlicerCache_");
    const reopened = openXlsx("Removed", updated);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]?.slicers).toBeUndefined();
    expect(reopened.snapshot.pivotTables?.[0]?.fieldSettings?.[0]?.filter).toMatchObject({ items: ["未结"] });
  } finally { await workbook.close(); }
});

it("retains an original whose linked controls disagree with the native report mask", async () => {
  const parts = unzipSync(await fixture());
  const path = Object.keys(parts).find(path => path.includes("/slicerCaches/"))!;
  parts[path] = strToU8(strFromU8(parts[path]!).replace('s="1"', 's="0"'));
  const bytes = zipSync(parts);
  const file = openXlsx("Inconsistent selection", bytes);
  expect(file.restrictions).toContain("未支持的数据透视表、缓存或工作表关系");
  expect(file.write(file.snapshot)).toEqual(bytes);
});
