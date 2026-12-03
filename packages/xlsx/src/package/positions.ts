import { isWorkbookAxisMove, isWorkbookAxisSplice, isWorkbookCellShift, validateWorkbookPositionEdit, workbookCellShiftWriteRange,
  workbookPositionEdits, workbookRangesOverlap, type WorkbookPositionEdit, type WorkbookSnapshot, type WorkbookStructuredTable } from "@quirekit/workbook";

/** @param snapshot - Pending save. @param axis - Source restrictions on axis positions.
 * @param shift - Source restrictions for local cell movement. @param sort - Source restrictions for row ordering.
 * @param freeze - Source restrictions on native panes. @param tables - Original native table owners. */
export function assertXlsxPositionWrites(snapshot: WorkbookSnapshot, axis: ReadonlyMap<string, string>,
  shift: ReadonlyMap<string, string>, sort: ReadonlyMap<string, string>, freeze: ReadonlyMap<string, string>,
  tables: readonly WorkbookStructuredTable[] = []): void {
  const directory = new Map(snapshot.sheets.map(sheet => [sheet.id, sheet]));
  const active = new Set((snapshot.structuredTables ?? tables).map(table => table.id));
  const retained = tables.filter(table => active.has(table.id));
  /** @param edit - Sheet edit or inherited copy edit. */
  function assertPosition(edit: WorkbookPositionEdit): void {
    validateWorkbookPositionEdit(edit);
    const sheet = directory.get(edit.sheetId);
    if (!sheet) throw new Error("结构修改指向已删除的工作表。");
    const rules = isWorkbookAxisSplice(edit) ? axis : isWorkbookCellShift(edit) || isWorkbookAxisMove(edit) ? shift : sort;
    const restriction = rules.get(sheet.origin?.sheetId ?? sheet.id);
    if (restriction) throw new Error(restriction);
    const native = retained.filter(table => table.range.sheetId === edit.sheetId);
    if (native.length && isWorkbookAxisSplice(edit)) throw new Error("原生表仍依赖所在行列，请先将表转换为区域。");
    if (native.length && isWorkbookCellShift(edit)) {
      const scope = workbookCellShiftWriteRange(edit);
      if (native.some(table => table.id !== edit.totalsTableId && workbookRangesOverlap(table.range, scope))) {
        throw new Error("结构修改涉及原文件的结构化表，请选择表外区域或调整所属表的汇总行。");
      }
    }
  }
  for (const sheet of snapshot.sheets) {
    const view = sheet.view;
    const restriction = freeze.get(sheet.origin?.sheetId ?? sheet.id);
    if (restriction && (view?.freeze.rows || view?.freeze.columns || view?.scrollAnchor)) throw new Error(restriction);
    for (const edit of workbookPositionEdits(sheet.origin)) {
      if (edit.sheetId !== sheet.id) throw new Error("复制工作表的结构修改指向另一张工作表。");
      assertPosition(edit);
    }
  }
  for (const edit of workbookPositionEdits(snapshot)) assertPosition(edit);
}
