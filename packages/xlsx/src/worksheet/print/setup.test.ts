import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../../index";

const sheetPath = "xl/worksheets/sheet1.xml", workbookPath = "xl/workbook.xml";
const seed: WorkbookSnapshot = { id: "print", name: "Ledger", version: 1, revision: 0,
  sheets: [{ id: "orders", name: "Q1, O'Brien", cells: [{ row: 1, column: 3, input: { kind: "value", value: 32 } }] }] };

/** @param workbook - Editing session. @param layout - Print command patch. @returns Published revision. */
async function saveLayout(workbook: WorkbookSession, layout: unknown) {
  const sheet = workbook.worksheets()[0]!;
  return workbook.commit(workbook.prepare({ baseRevision: workbook.revision, operationId: "print-" + workbook.revision,
    commands: [{ name: "setWorksheetPrintLayout", target: parseWorkbookRange(sheet.id, "A1"), params: { layout } }] }).id);
}

describe("native worksheet print layout", () => {
  it("keeps an ordinary scoped name when its reference is not a WPS bottom title", async () => {
    const bytes = createXlsx({ ...seed, definedNames: [{ id: "amount", name: "Print_Bottom_Titles", scopeSheetId: "orders",
      target: { kind: "range", range: parseWorkbookRange("orders", "D2") } }] });
    const source = openXlsx("Ledger", bytes);
    expect(source.snapshot.definedNames).toEqual([expect.objectContaining({ name: "Print_Bottom_Titles" })]);
    expect(source.snapshot.sheets[0]!.view?.printLayout?.bottomTitleRows).toBeUndefined();
    const workbook = await openWorkbook(source.snapshot);
    try {
      await saveLayout(workbook, { bottomTitleRows: "8:9" });
      expect(() => source.write(workbook.snapshot())).toThrow(/名称/u);
      expect(() => createXlsx(workbook.snapshot())).toThrow(/名称/u);
      expect(source.write(source.snapshot)).toEqual(bytes);
    } finally { await workbook.close(); }
  });

  it("reads, changes and clears native page centering without losing other print options", async () => {
    const parts = unzipSync(createXlsx(seed));
    parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!).replace(/(?=<pageMargins\b|<\/worksheet>)/u,
      '<printOptions horizontalCentered="true" verticalCentered="0" headings="0"/>'));
    const source = openXlsx("Ledger", zipSync(parts));
    expect(source.printLayoutRestrictions.size).toBe(0);
    const workbook = await openWorkbook(source.snapshot);
    try {
      const sheetId = workbook.worksheets()[0]!.id;
      expect(workbook.worksheetView(sheetId).printLayout).toMatchObject({ horizontalCentered: true });
      expect(workbook.worksheetView(sheetId).printLayout?.verticalCentered).toBeUndefined();
      await saveLayout(workbook, { horizontalCentered: false, verticalCentered: true });
      const changed = source.write(workbook.snapshot());
      const xml = strFromU8(unzipSync(changed)[sheetPath]!);
      expect(xml).not.toContain("horizontalCentered");
      expect(xml).toContain('verticalCentered="1"');
      expect(xml).toContain('headings="0"');
      const reopened = openXlsx("Ledger", changed);
      expect(reopened.snapshot.sheets[0]!.view?.printLayout).toEqual(workbook.worksheetView(sheetId).printLayout);
      await saveLayout(workbook, null);
      const reset = source.write(workbook.snapshot());
      const resetXml = strFromU8(unzipSync(reset)[sheetPath]!);
      expect(resetXml).not.toMatch(/horizontalCentered|verticalCentered/u);
      expect(resetXml).toContain('headings="0"');
      expect(openXlsx("Ledger", reset).snapshot.sheets[0]!.view?.printLayout).toBeUndefined();
    } finally { await workbook.close(); }
  });

  it("saves names, titles and physical settings without rewriting unrelated worksheet values", async () => {
    const original = openXlsx("Ledger", createXlsx(seed));
    const workbook = await openWorkbook(original.snapshot);
    try {
      await saveLayout(workbook, { areas: ["B2:D30", "A:C"], titleRows: "1:2", bottomTitleRows: "8:9", titleColumns: "A:A",
        paper: "a3", landscape: true, scaling: { kind: "fit", width: 1, height: 0 }, gridlines: true,
        pageOrder: "overThenDown", margins: { left: 0.6, right: 0.25, top: 0.4, bottom: 0.5 } });
      const bytes = original.write(workbook.snapshot());
      const parts = unzipSync(bytes);
      const xml = strFromU8(parts[workbookPath]!);
      expect(xml).toContain(`'Q1, O''Brien'!$B$2:$D$30,'Q1, O''Brien'!$A:$C`);
      expect(xml).toContain(`'Q1, O''Brien'!$1:$2,'Q1, O''Brien'!$A:$A`);
      expect(xml).toContain(`name="Print_Bottom_Titles" localSheetId="0">'Q1, O''Brien'!$8:$9</definedName>`);
      const sheet = strFromU8(parts[sheetPath]!);
      expect(sheet).toContain('<pageSetUpPr fitToPage="1"');
      expect(sheet).toContain('fitToWidth="1" fitToHeight="0"');
      expect(sheet).toContain("<v>32</v>");
      const reopened = openXlsx("Ledger", bytes);
      expect(reopened.snapshot.sheets[0]!.view?.printLayout).toEqual(workbook.snapshot().sheets[0]!.view?.printLayout);
      expect(reopened.axisRestrictions.size).toBe(0);
      const reset = await openWorkbook(reopened.snapshot);
      try {
        const id = reset.worksheets()[0]!.id;
        await reset.commit(reset.prepare({ baseRevision: 0, operationId: "relocate-areas", commands: [
          { name: "insertRows", target: parseWorkbookRange(id, "A2"), params: {} }
        ] }).id);
        const movedFile = openXlsx("Ledger", reopened.write(reset.snapshot()));
        expect(movedFile.snapshot.sheets[0]!.view?.printLayout).toMatchObject({
          areas: [{ startRow: 2, endRow: 30 }, { startRow: 0, endRow: 1048575 }], titleRows: { first: 0, last: 2 },
          bottomTitleRows: { first: 8, last: 9 }
        });
        await saveLayout(reset, null);
        const resetFile = reopened.write(reset.snapshot());
        expect(strFromU8(unzipSync(resetFile)[workbookPath]!)).not.toContain("_xlnm.Print_");
        expect(strFromU8(unzipSync(resetFile)[workbookPath]!)).not.toContain("Print_Bottom_Titles");
        expect(openXlsx("Ledger", resetFile).snapshot.sheets[0]!.view?.printLayout).toBeUndefined();
      } finally { await reset.close(); }
    } finally { await workbook.close(); }
  });

  it("round-trips full-axis manual breaks and dynamic text from a native worksheet", async () => {
    const parts = unzipSync(createXlsx(seed));
    parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!).replace("</worksheet>",
      '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.22" footer="0.25"/>' +
      '<pageSetup paperSize="9" firstPageNumber="10" useFirstPageNumber="1"/>' +
      '<headerFooter differentFirst="1" differentOddEven="1" scaleWithDoc="0"><oddHeader>&amp;L&amp;"Arial,Bold"&amp;10Ledger &amp;&amp; tax</oddHeader>' +
      '<oddFooter>&amp;C&amp;P / &amp;N</oddFooter><evenFooter>&amp;R&amp;A&amp;T</evenFooter><firstHeader>&amp;RStart</firstHeader></headerFooter>' +
      '<rowBreaks count="2" manualBreakCount="1"><brk id="4" max="16383" man="1"/><brk id="8" min="0" max="16383"/></rowBreaks>' +
      '<colBreaks count="1" manualBreakCount="1"><brk id="3" min="0" max="1048575" man="true"/></colBreaks></worksheet>'));
    const source = openXlsx("Ledger", zipSync(parts));
    expect(source.axisRestrictions.size).toBe(0);
    expect(source.printLayoutRestrictions.size).toBe(0);
    const sheet = source.snapshot.sheets[0]!;
    expect(sheet.view?.printLayout).toMatchObject({
      rowBreaks: [4], columnBreaks: [3], firstPageNumber: 10, margins: { header: 0.22, footer: 0.25 }, pageText: {
        header: { left: { text: "Ledger & tax", style: { fontFamily: "Arial", fontSize: 10, bold: true } } },
        footer: { center: { text: "{{page}} / {{pages}}" } }, first: { header: { right: { text: "Start" } } },
        even: { footer: { right: { text: "{{sheet}}{{time}}" } } }, scaleWithDocument: false
      }
    });
    const workbook = await openWorkbook(source.snapshot);
    try {
      await workbook.commit(workbook.prepare({ baseRevision: 0, operationId: "slide-page-boundary", commands: [
        { name: "insertRows", target: parseWorkbookRange(sheet.id, "A2"), params: {} }
      ] }).id);
      const moved = openXlsx("Ledger", source.write(workbook.snapshot()));
      expect(moved.snapshot.sheets[0]!.view?.printLayout?.rowBreaks).toEqual([5]);
      await saveLayout(workbook, { firstPageNumber: 3, columnBreaks: ["C"],
        margins: { left: 0.7, right: 0.7, top: 0.8, bottom: 0.75 }, pageText: {
        header: { left: { text: "收款 & {{sheet}}" } }, footer: { center: { text: "{{page}}-2026", style: { fontSize: 11 } }, right: { text: "2026年", style: { fontSize: 11 } } }, even: {}
      } });
      const exported = source.write(workbook.snapshot());
      const xml = strFromU8(unzipSync(exported)[sheetPath]!);
      expect(xml).toContain('firstPageNumber="3"');
      expect(xml).toContain('header="0.22" footer="0.25"');
      expect(xml).toContain('<oddHeader>&amp;L收款 &amp;&amp; &amp;A</oddHeader>');
      expect(xml).toContain("<oddFooter>&amp;C&amp;11&amp;P&amp;B&amp;B-2026&amp;R&amp;11&amp;B&amp;B2026年</oddFooter>");
      expect(xml).toContain('id="2" min="0" max="1048575" man="1"');
      expect(openXlsx("Ledger", exported).snapshot.sheets[0]!.view?.printLayout).toEqual(workbook.worksheetView(sheet.id).printLayout);
      await workbook.commit(workbook.prepare({ baseRevision: workbook.revision, operationId: "remove-page-boundary", commands: [
        { name: "deleteRows", target: parseWorkbookRange(sheet.id, "A6"), params: {} }
      ] }).id);
      expect(openXlsx("Ledger", source.write(workbook.snapshot())).snapshot.sheets[0]!.view?.printLayout?.rowBreaks).toBeUndefined();
      await saveLayout(workbook, null);
      expect(strFromU8(unzipSync(source.write(workbook.snapshot()))[sheetPath]!)).not.toMatch(/headerFooter|rowBreaks|colBreaks|firstPageNumber/);
    } finally { await workbook.close(); }
  });

  it("retains a native partial manual break as opaque print XML", async () => {
    const parts = unzipSync(createXlsx(seed));
    const partialBreak = '<rowBreaks count="1" manualBreakCount="1"><brk id="2" min="1" max="5" man="1"/></rowBreaks>';
    parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!).replace("</worksheet>", partialBreak + "</worksheet>"));
    const file = openXlsx("Ledger", zipSync(parts));
    const [sheet] = file.snapshot.sheets;
    expect(file.printLayoutRestrictions.has(sheet!.id)).toBe(true);
    expect(file.axisRestrictions.has(sheet!.id)).toBe(true);
    expect(file.cellShiftRestrictions.has(sheet!.id)).toBe(false);
    const workbook = await openWorkbook(file.snapshot, { printLayoutRestrictions: file.printLayoutRestrictions });
    try {
      await workbook.commit(workbook.prepare({ baseRevision: 0, operationId: "edit-safe-cell", commands: [
        { name: "setCells", target: parseWorkbookRange(sheet!.id, "D2"), params: { cells: [[{ kind: "value", value: 72 }]] } }
      ] }).id);
      expect(strFromU8(unzipSync(file.write(workbook.snapshot()))[sheetPath]!)).toContain(partialBreak);
    } finally { await workbook.close(); }
  });

  it("protects unrecognized printing instructions while allowing unrelated cells to be edited", async () => {
    const parts = unzipSync(createXlsx(seed));
    parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!).replace("</worksheet>",
      '<pageSetup paperSize="999" /><headerFooter><oddFooter>&amp;P</oddFooter></headerFooter></worksheet>'));
    const source = openXlsx("Ledger", zipSync(parts));
    expect(source.restrictions).toEqual([]);
    const sheet = source.snapshot.sheets[0]!;
    expect(source.printLayoutRestrictions.get(sheet.id)).toBeTruthy();
    const workbook = await openWorkbook(source.snapshot, { printLayoutRestrictions: source.printLayoutRestrictions });
    try {
      await expect(saveLayout(workbook, { paper: "a3" })).rejects.toThrow(/打印/);
      await workbook.commit(workbook.prepare({ baseRevision: 0, operationId: "edit-value", commands: [
        { name: "setCells", target: parseWorkbookRange(sheet.id, "D2"), params: { cells: [[{ kind: "value", value: 64 }]] } }
      ] }).id);
      const preserved = strFromU8(unzipSync(source.write(workbook.snapshot()))[sheetPath]!);
      expect(preserved).toContain('paperSize="999"');
      expect(preserved).toContain("<oddFooter>&amp;P</oddFooter>");
      expect(preserved).toContain("<v>64</v>");
    } finally { await workbook.close(); }
  });
});
