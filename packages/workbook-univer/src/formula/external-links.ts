import { UniverInstanceType, type ICellData, type IObjectMatrixPrimitiveType, type IWorkbookData, type Univer, type Workbook } from "@univerjs/core";
import { mapWorkbookExternalReferences, workbookColumns, workbookRangeSize, workbookRows, type WorkbookSnapshot } from "@quirekit/workbook";
import { toUniverResultData } from "./result-cache";

/**
 * Fills the private calculation instance with the explicitly cached values of each referenced workbook.
 * @param univer - Isolated formula instance with no editor or remote provider.
 * @param snapshot - Authored formulas and offline source caches.
 * @returns Projection from native link slots to exact loaded workbook references.
 */
export function mountUniverExternalLinks(univer: Univer, snapshot: Pick<WorkbookSnapshot, "id" | "name" | "externalLinks">) {
  const { id, name, externalLinks } = snapshot;
  const books = new Map((externalLinks ?? []).map(link => {
    // Source qualifiers must be unique in this calculation, including when a user gives the destination the same name.
    let unit = "QuireKitExternal_" + link.slot;
    while (unit.toUpperCase() === name.toUpperCase() || unit === id) unit += "_";
    const sheets = link.sheets.map((sheet, index) => {
      const id = "source-sheet-" + index;
      const cellData: IObjectMatrixPrimitiveType<ICellData> = {};
      const stored = new Set<number>();
      for (const { row, column, result } of sheet.cells) {
        stored.add(row * workbookColumns + column);
        const cell = result.status === "error" ? result : result.value === null ? undefined : { status: "value" as const, value: result.value };
        if (cell) (cellData[row] ??= {})[column] = toUniverResultData(cell);
      }
      return { sheet: { id, name: sheet.name, rowCount: workbookRows, columnCount: workbookColumns, cellData },
        stored, covered: new Map<string, boolean>() };
    });
    univer.createUnit<IWorkbookData, Workbook>(UniverInstanceType.UNIVER_SHEET, {
      id: unit, name: unit, sheetOrder: sheets.map(({ sheet }) => sheet.id),
      sheets: Object.fromEntries(sheets.map(({ sheet }) => [sheet.id, sheet]))
    });
    return [link.slot, { unit, sheets: new Map(sheets.map(source => [source.sheet.name.toUpperCase(), source])) }] as const;
  }));

  /** @param formula - Authored native formula. @returns Formula for the private projection only. */
  return function project(formula: string): string {
    const result = mapWorkbookExternalReferences(formula, ({ slot, range, address }) => {
      const book = books.get(slot);
      const source = book?.sheets.get(range.sheetId.toUpperCase());
      if (!book || !source || workbookRangeSize(range) > source.stored.size) return "#REF!";
      let available = source.covered.get(address);
      if (available === undefined) {
        available = true;
        for (let row = range.startRow; available && row <= range.endRow; row++) {
          for (let column = range.startColumn; column <= range.endColumn; column++) {
            if (!source.stored.has(row * workbookColumns + column)) { available = false; break; }
          }
        }
        if (source.covered.size < 4096) source.covered.set(address, available);
      }
      return available ? "'[" + book.unit + "]" + source.sheet.name.replaceAll("'", "''") + "'!" + address : "#REF!";
    });
    return result.complete ? result.formula : "=#REF!";
  };
}
