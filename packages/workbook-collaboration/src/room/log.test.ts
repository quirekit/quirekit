import { expect, it } from "vitest";
import type { WorkbookSnapshot } from "@quirekit/workbook";
import { fitsWorkbookRoomBaseline, workbookRoomBytes } from "./log";

it("counts UTF-8, escape sequences and hidden sheets at the exact baseline boundary", () => {
  const book: WorkbookSnapshot = { version: 1, revision: 0, name: "明细📄", id: "source", sheets: [
    { id: "one", name: "首页", cells: [] },
    { id: "two", name: "历史", visibility: "hidden", cells: [
      { row: 1, column: 40, input: { kind: "value", value: '门店\n"002"\\\t' } },
      { row: 2, column: 1, input: { kind: "value", value: 2.75 } }
    ] }
  ] };
  const bytes = workbookRoomBytes(book);
  expect(fitsWorkbookRoomBaseline(book, bytes)).toBe(true);
  expect(fitsWorkbookRoomBaseline(book, bytes - 1)).toBe(false);
  expect(fitsWorkbookRoomBaseline(book, JSON.stringify(book).length)).toBe(false);
  expect(fitsWorkbookRoomBaseline(book, NaN)).toBe(false);
});

it("stops before reading the rest of a baseline that cannot fit even without encoding", () => {
  const book: WorkbookSnapshot = { version: 1, revision: 0, name: "订单".repeat(500), id: "source",
    /** @returns Never reached when the initial fields already exceed the budget. */
    get sheets(): never { throw new Error("Should not visit later input"); } };
  expect(fitsWorkbookRoomBaseline(book, 512)).toBe(false);
});
