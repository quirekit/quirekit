// @vitest-environment happy-dom

import { describe, expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange } from "@quirekit/workbook";
import { bindGridClipboard } from "./clipboard";
import { copyGridClipboard } from "./clipboard/payload";
import { planGridClipboardPaste } from "./clipboard/plan";

describe("Grid clipboard focus", () => {
  it("never copies, cuts, or pastes against a retained cell while a drawing has focus", async () => {
    const workbook = await openWorkbook({ version: 1, revision: 0, id: "book", name: "Workbook", dateSystem: "1900",
      sheets: [{ id: "sheet", name: "Sheet", cells: [{ row: 0, column: 0, input: { kind: "value", value: "Private cell" } }] }] });
    const parent = document.createElement("div");
    const onEdit = vi.fn(), onError = vi.fn();
    const unbind = bindGridClipboard({ parent, workbook, onEdit, onError, onSelection: vi.fn(), onHistory: vi.fn() }, () => null);
    try {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", "existing clipboard contents");
      for (const name of ["copy", "cut", "paste"]) {
        const event = new ClipboardEvent(name, { clipboardData, cancelable: true, bubbles: true });
        parent.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
      }
      expect(clipboardData.getData("text/plain")).toBe("existing clipboard contents");
      expect(onEdit).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
      expect(workbook.revision).toBe(0);
    } finally {
      unbind.dispose();
      await workbook.close();
    }
  });

  it.each([false, true])("plans plain text after the previous local input and rejects any intervening edit (%s)", async extra => {
    const workbook = await openWorkbook({ version: 1, revision: 0, id: "book", name: "Orders",
      sheets: [{ id: "sheet", name: "Orders", cells: [] }] });
    const parent = document.createElement("div");
    const range = parseWorkbookRange("sheet", "J1");
    let finish!: (revision: number) => void;
    const pending = new Promise<number>(resolve => { finish = resolve; });
    const onEdit = vi.fn(), onError = vi.fn();
    const binding = bindGridClipboard({ parent, workbook, onEdit, onError, onSelection: vi.fn(), onHistory: vi.fn(),
      inputBeforePaste: revision => revision === 0 ? pending : undefined }, () => ({ range }));
    try {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", "12\n13");
      parent.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true }));
      clipboardData.clearData();
      expect(onEdit).not.toHaveBeenCalled();
      for (const cell of extra ? ["B1", "A1"] : ["B1"]) {
        await workbook.commit(workbook.prepare({ operationId: cell, baseRevision: workbook.revision, commands: [
          { name: "setCells", target: parseWorkbookRange("sheet", cell), params: { value: 5 } }
        ] }).id);
      }
      finish(1);
      await pending;
      await Promise.resolve();
      if (extra) {
        expect(onError).toHaveBeenCalledOnce();
        expect(onEdit).not.toHaveBeenCalled();
      } else {
        expect(onEdit).toHaveBeenCalledWith([expect.objectContaining({ name: "pasteCells",
          target: parseWorkbookRange("sheet", "J1:J2") })], 1);
        expect(onError).not.toHaveBeenCalled();
      }
    } finally { binding.dispose(); await workbook.close(); }
  });

  it("copies filtered results and avoids writing to rows hidden by the filter", async () => {
    const range = parseWorkbookRange("sheet", "A2:A4");
    const workbook = await openWorkbook({
      version: 1, revision: 0, id: "book", name: "Workbook", dateSystem: "1900",
      sheets: [{ id: "sheet", name: "Sheet",
        cells: ["first", "hidden", "last"].map((value, index) => ({ row: index + 1, column: 0, input: { kind: "value", value } })),
        autoFilter: { range: parseWorkbookRange("sheet", "A1:A4"), hiddenRows: [2],
          columns: [{ column: 0, rule: { kind: "values", values: ["first", "last"], blanks: false } }] }
      }]
    });
    const parent = document.createElement("div");
    const onEdit = vi.fn(), onError = vi.fn();
    const unbind = bindGridClipboard({ parent, workbook, onEdit, onError, onSelection: vi.fn(), onHistory: vi.fn() }, () => ({ range }));
    try {
      const clipboardData = new DataTransfer();
      parent.dispatchEvent(new ClipboardEvent("copy", { clipboardData, cancelable: true }));
      expect(clipboardData.getData("text/plain")).toBe("first\nlast");
      parent.dispatchEvent(new ClipboardEvent("cut", { clipboardData, cancelable: true }));
      parent.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true }));
      expect(onError.mock.calls.map(([error]) => error.message)).toEqual([
        "剪切区域包含筛选隐藏的行，请选择连续可见的区域。",
        "粘贴区域包含筛选隐藏的行，请选择连续可见的区域或仅粘贴到可见单元格。"
      ]);
      expect(onEdit).not.toHaveBeenCalled();
    } finally {
      unbind.dispose();
      await workbook.close();
    }
  });
});

it("copies an external formula and its displayed value as separate paste choices", async () => {
  const formula = '=_wpsfn.WPSAI.TRANSLATE(A2,"英语")';
  const workbook = await openWorkbook({ version: 1, revision: 0, id: "external", name: "External", sheets: [{ id: "sheet", name: "Sheet", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula, externalResult: { status: "value", value: "Paid" } } }
  ] }] });
  try {
    const source = parseWorkbookRange("sheet", "A1");
    const target = parseWorkbookRange("sheet", "B1");
    const { data, text } = copyGridClipboard([source], workbook, 1);
    const formulas = planGridClipboardPaste("paste-formulas", data, text, workbook, target);
    const values = planGridClipboardPaste("paste-values", data, text, workbook, target);
    expect(text).toBe("Paid");
    expect(formulas[0]?.params).toMatchObject({ cells: [[{ kind: "formula", formula }]] });
    expect(JSON.stringify(formulas)).not.toContain("externalResult");
    await workbook.commit(workbook.prepare({ operationId: "paste-saved-value", baseRevision: 0, commands: values }).id);
    expect(workbook.readCell({ sheetId: "sheet", row: 0, column: 1 }).input).toEqual({ kind: "value", value: "Paid" });
  } finally { await workbook.close(); }
});

it("copies image resources once and remaps a conflicting local ID when pasting into another workbook", async () => {
  const original = { id: "xlsx-image-1", mimeType: "image/png",
    data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT4sAAAAASUVORK5CYII=" } as const;
  const image = { kind: "image", assetId: original.id, alt: "Product" } as const;
  const contents = { version: 1, revision: 0, id: "source", name: "Source", sheets: [
    { id: "sheet", name: "Sheet", cells: [
      { row: 0, column: 0, input: image }, { row: 1, column: 0, input: image }
    ] }
  ] } as const;
  const source = await openWorkbook({ ...contents, imageAssets: [original] });
  const conflicting = { ...original, data: original.data.slice(0, -4) + "AA==" };
  const destination = await openWorkbook({ ...contents, id: "dest", imageAssets: [conflicting] });
  const first = document.createElement("div"), second = document.createElement("div");
  const onError = vi.fn(), onEdit = vi.fn();
  const hooks = { onEdit, onError, onSelection: vi.fn(), onHistory: vi.fn() };
  const copying = bindGridClipboard({ ...hooks, parent: first, workbook: source }, () => ({ range: parseWorkbookRange("sheet", "A1:A2") }));
  const pasting = bindGridClipboard({ ...hooks, parent: second, workbook: destination }, () => ({ range: parseWorkbookRange("sheet", "C1") }));
  try {
    const data = new DataTransfer();
    first.dispatchEvent(new ClipboardEvent("copy", { clipboardData: data, cancelable: true }));
    expect(data.getData("text/plain")).toBe("Product\nProduct");
    const raw = JSON.parse(data.getData("application/x-quirekit-workbook"));
    expect(raw.imageAssets).toEqual([original]);
    second.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, cancelable: true }));
    expect(onError).not.toHaveBeenCalled();
    expect(onEdit).toHaveBeenCalledTimes(1);
    const commands = onEdit.mock.calls[0]?.[0];
    const edit = destination.prepare({ operationId: "paste", baseRevision: 0, commands });
    await destination.commit(edit.id);
    const firstCopy = destination.readCell({ sheetId: "sheet", row: 0, column: 2 }).input;
    expect(firstCopy?.kind).toBe("image");
    if (firstCopy?.kind !== "image") throw new Error("Image paste did not publish an image value.");
    expect(firstCopy.assetId).not.toBe(original.id);
    expect(destination.imageAsset(firstCopy.assetId)?.data).toBe(original.data);
    expect(destination.readCell({ sheetId: "sheet", row: 1, column: 2 }).input).toEqual(firstCopy);
    expect(destination.imageAsset(original.id)).toEqual(conflicting);
  } finally {
    copying.dispose();
    pasting.dispose();
    await Promise.all([source.close(), destination.close()]);
  }
});

it("transfers shrink-to-fit with formats and clears it when pasting an earlier format payload", async () => {
  const sheetId = "sheet";
  const range = parseWorkbookRange(sheetId, "B1");
  const target = { sheetId, row: 0, column: 1 };
  const workbook = await openWorkbook({ version: 1, revision: 0, id: "book", name: "Workbook", sheets: [{
    id: sheetId, name: "Sheet", cells: [{ row: 0, column: 1, input: { kind: "value", value: "Keep this value" } }],
    formats: [{ row: 0, column: 0, format: { shrinkToFit: true } }]
  }] });
  try {
    const { data, text } = copyGridClipboard([parseWorkbookRange(sheetId, "A1")], workbook, 100);
    const formatted = planGridClipboardPaste("paste-formats", data, text, workbook, range);
    const edit = workbook.prepare({ operationId: "paste-fitted-format", baseRevision: 0, commands: formatted });
    await workbook.commit(edit.id);
    expect(workbook.readFormat(target).shrinkToFit).toBe(true);
    expect(workbook.readCell(target).input).toEqual({ kind: "value", value: "Keep this value" });

    const olderPayload = JSON.parse(data);
    delete olderPayload.formats.styles[0].shrinkToFit;
    const earlier = planGridClipboardPaste("paste-formats", JSON.stringify(olderPayload), text, workbook, range);
    const reset = workbook.prepare({ operationId: "paste-ordinary-format", baseRevision: 1, commands: earlier });
    await workbook.commit(reset.id);
    expect(workbook.readFormat(target).shrinkToFit).toBe(false);
    await workbook.undo("restore-fitted-format");
    expect(workbook.readFormat(target).shrinkToFit).toBe(true);
  } finally { await workbook.close(); }
});

it("keeps web links and drops workbook-local targets when pasting into a different workbook", async () => {
  const worksheet = "sheet";
  const range = parseWorkbookRange(worksheet, "A1:A2");
  const source = await openWorkbook({ version: 1, revision: 0, id: "source", name: "Source", sheets: [{
    id: worksheet, name: "Sheet", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "External" } },
      { row: 1, column: 0, input: { kind: "value", value: "Internal" } }
    ], hyperlinks: [
      { row: 0, column: 0, hyperlink: { target: { kind: "external", href: "https://example.test/report" } } },
      { row: 1, column: 0, hyperlink: { target: { kind: "worksheet", range: parseWorkbookRange(worksheet, "D3") } } }
    ]
  }] });
  const other = await openWorkbook({ version: 1, revision: 0, id: "other", name: "Other",
    sheets: [{ id: worksheet, name: "Other sheet", cells: [] }] });
  try {
    const { data, text } = copyGridClipboard([range], source, 100);
    const same = planGridClipboardPaste("paste", data, text, source, parseWorkbookRange(worksheet, "B1"));
    const local = source.prepare({ operationId: "paste-local-links", baseRevision: 0, commands: same });
    await source.commit(local.id);
    expect(source.readHyperlink({ sheetId: worksheet, row: 1, column: 1 })?.target)
      .toEqual({ kind: "worksheet", range: parseWorkbookRange(worksheet, "D3") });
    const copy = planGridClipboardPaste("paste", data, text, other, range);
    const edit = other.prepare({ operationId: "paste-links", baseRevision: 0, commands: copy });
    await other.commit(edit.id);
    expect(other.readCell({ sheetId: worksheet, row: 0, column: 0 }).hyperlink?.target)
      .toEqual({ kind: "external", href: "https://example.test/report" });
    expect(other.readCell({ sheetId: worksheet, row: 1, column: 0 })).toMatchObject({ input: { kind: "value", value: "Internal" } });
    expect(other.readHyperlink({ sheetId: worksheet, row: 1, column: 0 })).toBeNull();
  } finally { await Promise.all([source.close(), other.close()]); }
});
