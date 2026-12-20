import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "../../index";

const range = parseWorkbookRange("orders", "A2:A3");
const moved = parseWorkbookRange("report", "B3:B4");
const target = { kind: "worksheet" as const, range };
const link = { target, tooltip: "Review receipts", display: "Receipts" };
const seed: WorkbookSnapshot = { version: 1, id: "links", name: "Follow-up", revision: 0, sheets: [
  { id: "orders", name: "Orders", cells: [{ row: 1, column: 0, input: { kind: "value", value: 50 } }],
    hyperlinks: [{ row: 1, column: 0, hyperlink: link }] },
  { id: "report", name: "Report", cells: [], hyperlinks: [
    { row: 2, column: 1, hyperlink: { target: { kind: "external", href: "https://example.org/" } } }
  ] },
  { id: "index", name: "Index", cells: [], hyperlinks: [
    { row: 0, column: 1, hyperlink: link },
    { row: 0, column: 2, hyperlink: { target: { ...target, range: parseWorkbookRange("orders", "A2:A4") } } }
  ] }
] };
const cut = { name: "moveCells", target: moved, params: { sourceSheetId: "orders", source: "A2:A3" } };
const anchor = { sheetId: "index", row: 0, column: 1 };

it("updates sparse internal links, including incoming cells and newly attached links, without widening partial targets", async () => {
  const book = await openWorkbook(seed);
  try {
    const before = book.snapshot();
    await book.commit(book.prepare({ operationId: "cut", baseRevision: 0, commands: [
      { name: "setCellHyperlink", target: parseWorkbookRange("index", "A1"),
        params: { text: "Open", target: { kind: "worksheet", sheetId: "orders", range: "A3" } } },
      cut
    ] }).id);
    const updated = { ...link, target: { ...target, range: moved } };
    expect(book.readCell(anchor).hyperlink).toEqual(updated);
    expect(book.readCell({ ...anchor, column: 0 }).hyperlink?.target).toMatchObject({ range: parseWorkbookRange("report", "B4") });
    expect(book.readCell({ ...anchor, column: 2 }).hyperlink?.target).toMatchObject({ range: parseWorkbookRange("orders", "A2:A4") });
    expect(book.readCell({ sheetId: "report", row: 2, column: 1 }).hyperlink).toEqual(updated);
    const after = book.snapshot();
    await book.undo("undo-cut");
    expect(book.snapshot().sheets).toEqual(before.sheets);
    await book.redo("redo-cut");
    expect(book.snapshot().sheets).toEqual(after.sheets);
  } finally { await book.close(); }
});

it("denies the entire cut if a linked destination on another sheet cannot be updated", async () => {
  const book = await openWorkbook(seed, { authorizeWrite: ranges => ranges.every(r => r.sheetId !== "index") });
  try {
    const before = book.snapshot();
    expect(() => book.prepare({ operationId: "protected", baseRevision: 0, commands: [cut] }))
      .toThrow(expect.objectContaining({ code: "permission-denied" }));
    expect(book.snapshot()).toEqual(before);
  } finally { await book.close(); }
});

it("translates each link once even when the target also intersects the cut", async () => {
  const book = await openWorkbook(seed);
  try {
    const partial = parseWorkbookRange("orders", "A3:A4");
    await book.commit(book.prepare({ operationId: "overlap", baseRevision: 0, commands: [{ ...cut, target: partial }] }).id);
    expect(book.readCell(anchor).hyperlink?.target).toEqual({ ...target, range: partial });
    expect(book.readCell({ sheetId: "orders", row: 2, column: 0 }).hyperlink?.target).toEqual({ ...target, range: partial });
  } finally { await book.close(); }
});
