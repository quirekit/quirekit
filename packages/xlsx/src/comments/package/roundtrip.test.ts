import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { v4 as uuidv4 } from "uuid";
import { openWorkbook, parseWorkbookRange, type WorkbookCommentThread, type WorkbookCommandCall, type WorkbookSession,
  type WorkbookSnapshot } from "@quirekit/workbook";
import { describe, expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const seed: WorkbookSnapshot = { id: "review-workbook", version: 1, revision: 0, name: "审阅订单", sheets: [
  { id: "orders", name: "订单", cells: [{ row: 0, column: 0, input: { kind: "value", value: "订单号" } }] },
  { id: "summary", name: "汇总", cells: [] }
] };
const person = { id: uuidv4(), name: "巡检人" }, reviewer = { id: uuidv4(), name: "审阅人" }, id = uuidv4();
const thread: WorkbookCommentThread = { id, cell: { sheetId: "orders", row: 1, column: 1 }, kind: "thread", resolved: true, messages: [
  { id, author: person, text: "请核对 <金额> & 单位\n带字面值 _x0041_ 😀", createdAt: 1_800_000_000_000 },
  { id: uuidv4(), author: reviewer, text: "已核对结清" }
] };

/** @param workbook - Installed worksheet. @param commands - Requests at the current revision. @returns Confirmed receipt. */
function edit(workbook: WorkbookSession, ...commands: WorkbookCommandCall[]) {
  const baseRevision = workbook.revision;
  return workbook.commit(workbook.prepare({ baseRevision, operationId: "comment-" + baseRevision, commands }).id);
}

describe("native worksheet comments", () => {
  it("moves imported notes and range discussions between sheets without leaving native markers behind", async () => {
    const noteId = uuidv4();
    const note: WorkbookCommentThread = { id: noteId, kind: "note", resolved: false,
      cell: { sheetId: "orders", row: 2, column: 0 }, messages: [{ id: noteId, author: reviewer, text: "复核订单号" }] };
    const region = { ...thread, range: parseWorkbookRange("orders", "A2:B3") };
    const file = openXlsx("订单审阅", createXlsx({ ...seed, commentThreads: [region, note] }));
    expect(file.restrictions).toEqual([]);
    const sourceSheetId = file.snapshot.sheets[0]!.id;
    const sheetId = file.snapshot.sheets[1]!.id;
    const workbook = await openWorkbook(file.snapshot);
    try {
      const target = parseWorkbookRange(sheetId, "C5:D6");
      await edit(workbook, { name: "moveCells", target, params: { sourceSheetId, source: "A2:B3" } });
      const bytes = file.write(workbook.snapshot());
      const parts = unzipSync(bytes);
      expect(strFromU8(parts["xl/worksheets/sheet1.xml"]!)).not.toMatch(/legacyDrawing|comment-ranges/u);
      expect(strFromU8(parts["xl/worksheets/sheet2.xml"]!)).toContain('anchor="D5" ref="C5:D6"');
      const modern = Object.keys(parts).filter(path => path.includes("/threadedComments/"));
      const legacy = Object.keys(parts).filter(path => path.includes("/comments/"));
      expect(modern).toHaveLength(1);
      expect(legacy).toHaveLength(1);
      expect(strFromU8(parts[modern[0]!]!)).toContain('ref="D5"');
      expect(strFromU8(parts[legacy[0]!]!)).toContain('ref="C6"');
      const moved = openXlsx("汇总审阅", bytes);
      expect(moved.restrictions).toEqual([]);
      expect(moved.snapshot.commentThreads).toHaveLength(2);
      expect(moved.snapshot.commentThreads).toContainEqual({ ...region, range: target, cell: { sheetId, row: 4, column: 3 } });
      expect(moved.snapshot.commentThreads).toContainEqual(expect.objectContaining({
        id: noteId, kind: "note", cell: { sheetId, row: 5, column: 2 },
        messages: [expect.objectContaining({ text: "复核订单号", author: expect.objectContaining({ name: reviewer.name }) })]
      }));
      await workbook.undo("restore-comments");
      expect(workbook.commentThreads()).toEqual(file.snapshot.commentThreads);
      expect(file.write(workbook.snapshot())).toEqual(file.original());
    } finally { await workbook.close(); }
  });

  it("keeps both native threads and readable compatibility notes at the same location through a row insertion", async () => {
    const bytes = createXlsx({ ...seed, commentThreads: [thread] });
    const parts = unzipSync(bytes);
    const modern = Object.keys(parts).find(path => path.includes("/threadedComments/"))!;
    const note = Object.keys(parts).find(path => path.includes("/comments/"))!;
    expect(strFromU8(parts[modern]!)).toContain('ref="B2"');
    expect(strFromU8(parts[modern]!)).toContain('done="1"');
    expect(strFromU8(parts[note]!)).toContain("tc={" + id.toUpperCase() + "}");
    expect(strFromU8(parts[note]!)).toContain("已核对结清");
    const file = openXlsx("审阅订单", bytes);
    expect(file.restrictions).toEqual([]);
    const sheet = file.snapshot.sheets[0]!.id;
    expect(file.snapshot.commentThreads).toEqual([{ ...thread, cell: { ...thread.cell, sheetId: sheet } }]);
    expect(file.write(file.snapshot)).toEqual(bytes);
    const workbook = await openWorkbook(file.snapshot, { commentActor: () => person });
    try {
      await edit(workbook, { name: "insertRows", target: parseWorkbookRange(sheet, "B2"), params: { position: "before" } });
      const result = openXlsx("移动后", file.write(workbook.snapshot()));
      expect(result.restrictions).toEqual([]);
      expect(result.snapshot.commentThreads?.[0]).toMatchObject({ id, cell: { row: 2, column: 1 }, resolved: true, messages: thread.messages });
      await edit(workbook, { name: "removeCellComment", target: parseWorkbookRange(sheet, "B3"), params: { threadId: id, messageId: id } });
      const cleared = unzipSync(file.write(workbook.snapshot()));
      expect(Object.keys(cleared).filter(path => /threadedComments|\/comments\/|\/persons\/|\.vml$/u.test(path))).toEqual([]);
      expect(strFromU8(cleared["xl/worksheets/sheet1.xml"]!)).not.toContain("legacyDrawing");
      expect(cleared["xl/worksheets/sheet2.xml"]).toEqual(parts["xl/worksheets/sheet2.xml"]);
    } finally { await workbook.close(); }
  });

  it("keeps legacy notes until a reply promotes them and protects an unsupported drawing", async () => {
    const note: WorkbookCommentThread = { ...thread, kind: "note", resolved: false, messages: [thread.messages[0]] };
    const bytes = createXlsx({ ...seed, commentThreads: [note] });
    const file = openXlsx("旧式批注", bytes);
    expect(file.restrictions).toEqual([]);
    expect(file.snapshot.commentThreads?.[0]).toMatchObject({ id, kind: "note", messages: [{ text: note.messages[0].text, author: { name: person.name } }] });
    const workbook = await openWorkbook(file.snapshot, { commentActor: () => reviewer });
    try {
      const target = parseWorkbookRange(file.snapshot.sheets[0]!.id, "B2");
      await edit(workbook, { name: "replyToCellComment", target, params: { threadId: id, text: "转成线程" } });
      const reopened = openXlsx("回复批注", file.write(workbook.snapshot()));
      expect(reopened.restrictions).toEqual([]);
      expect(reopened.snapshot.commentThreads?.[0]).toMatchObject({ id, kind: "thread", messages: [{ text: note.messages[0].text }, { text: "转成线程" }] });
    } finally { await workbook.close(); }
    const modified = unzipSync(bytes);
    const drawing = Object.keys(modified).find(path => path.endsWith(".vml"))!;
    modified[drawing] = strToU8(strFromU8(modified[drawing]!).replace('ObjectType="Note"', 'ObjectType="Button"'));
    const unsupported = zipSync(modified);
    const original = openXlsx("附加控件", unsupported);
    expect(original.restrictions).toContain("存在无法安全写回的单元格评论或旧式批注");
    expect(original.original()).toEqual(unsupported);
  });

  it("preserves a range and its native anchor, with a single-cell fallback if the extension is removed", async () => {
    const range = parseWorkbookRange("orders", "A2:D4");
    const file = createXlsx({ ...seed, commentThreads: [{ ...thread, range }] });
    const parts = unzipSync(file);
    const path = "xl/worksheets/sheet1.xml";
    const sheetXml = strFromU8(parts[path]!);
    expect(sheetXml).toContain('anchor="B2" ref="A2:D4"');
    const modern = Object.keys(parts).find(name => name.includes("/threadedComments/"))!;
    const legacy = Object.keys(parts).find(name => name.includes("/comments/"))!;
    expect(strFromU8(parts[modern]!)).toContain('ref="B2"');
    expect(strFromU8(parts[legacy]!)).toContain('ref="B2"');

    const opened = openXlsx("选区评论", file);
    expect(opened.restrictions).toEqual([]);
    const sheetId = opened.snapshot.sheets[0]!.id;
    expect(opened.snapshot.commentThreads).toEqual([{ ...thread, cell: { ...thread.cell, sheetId }, range: { ...range, sheetId } }]);
    const workbook = await openWorkbook(opened.snapshot, { commentActor: () => person });
    try {
      await edit(workbook, { name: "deleteRows", target: parseWorkbookRange(sheetId, "B2"), params: {} });
      const moved = openXlsx("范围移动", opened.write(workbook.snapshot()));
      expect(moved.restrictions).toEqual([]);
      expect(moved.snapshot.commentThreads?.[0]).toMatchObject({ id, range: parseWorkbookRange(sheetId, "A2:D3"),
        cell: { row: 1, column: 0 }, messages: thread.messages });
    } finally { await workbook.close(); }

    parts[path] = strToU8(sheetXml.replace(/<extLst>[\s\S]*?<\/extLst>/u, ""));
    const compatible = openXlsx("兼容批注", zipSync(parts));
    expect(compatible.restrictions).toEqual([]);
    expect(compatible.snapshot.commentThreads).toEqual([{ ...thread, cell: { ...thread.cell, sheetId } }]);
  });
});
