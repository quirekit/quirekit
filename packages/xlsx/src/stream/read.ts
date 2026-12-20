import { isWorkbookWorksheetVisible } from "@quirekit/workbook";
import { maximumXlsxInputBytes } from "../opc/archive";
import { readRelationships, relationshipOfType, relationshipsPath } from "../opc/relationships";
import { child, isTrue, parsePart, rootOf, spreadNs } from "../opc/xml";
import { readXlsxWorksheetDirectory } from "../package/open/directory";
import { exceedsXlsxEditBudget, fitsRowCalculation } from "../worksheet/data/budget";
import { directory } from "./archive/directory";
import { metadata } from "./archive/part";
import { readNumberFormats } from "./sheet/formats";
import { scanSheet } from "./sheet/scan";
import type { XlsxView } from "./types";

const scanThreshold = 2 * 1024 * 1024;

/** @param file - Immutable XLSX source retained for the lifetime of this view.
 * @param signal - Optional directory read lifetime. @returns Worksheet choices without opening the editable model. */
export async function openXlsxView(file: Blob, signal?: AbortSignal): Promise<XlsxView> {
  signal?.throwIfAborted();
  const { members, expanded } = await directory(file);
  /** @param path - Resolved OPC path. @returns A member of this archive, never an external target. */
  function member(path: string) {
    const entry = members.get(path);
    if (!entry) throw new Error("XLSX 缺少引用的部件。");
    return entry;
  }
  /** @param path - Bounded manifest path. @returns Verified metadata document. */
  async function document(path: string) {
    return parsePart(await metadata(file, member(path), signal), path);
  }
  const root = readRelationships(await document(relationshipsPath("")), "");
  const path = relationshipOfType(root, "officeDocument")?.path;
  if (!path) throw new Error("该文件没有可读取的 XLSX 工作簿。");
  const workbook = rootOf(await document(path), spreadNs, "workbook");
  const dateSystem = isTrue(child(workbook, "workbookPr")?.getAttribute("date1904")) ? "1904" : "1900";
  const rels = readRelationships(await document(relationshipsPath(path)), path);
  const { entries, initialWorksheetId } = readXlsxWorksheetDirectory(workbook, rels, new Set());
  const visible = entries.filter(isWorkbookWorksheetVisible);
  const styles = relationshipOfType(rels, "styles")?.path;
  const strings = relationshipOfType(rels, "sharedStrings")?.path;
  const largeSharedStrings = !!strings && member(strings).length >= scanThreshold;
  const viewOnly = file.size > maximumXlsxInputBytes || expanded > maximumXlsxInputBytes;
  const worksheetBytes = entries.reduce((count, entry) => count + member(entry.path).length, 0);
  // A small dashboard does not grant automatic admission to an unscanned archive sheet.
  // Count all native worksheet bytes without publishing the names of hidden worksheets.
  const sheets = visible.map(({ id, name, path }) => {
    const bytes = member(path).length;
    return { id, name, bytes, otherSheetsNeedScan: worksheetBytes - bytes >= scanThreshold };
  });
  return {
    sheets, initialSheetId: initialWorksheetId!, dateSystem, expanded, viewOnly,
    largeSharedStrings, needsScan: viewOnly || largeSharedStrings || worksheetBytes >= scanThreshold,
    /** @param id - Visible sheet. @param options - Independent scan lifetime.
     * @returns A compact row index detached from the native workbook. */
    async scan(id, options = {}) {
      options.signal?.throwIfAborted();
      const entry = visible.find(sheet => sheet.id === id);
      if (!entry) throw new Error("请选择可见的工作表。");
      const formats = styles ? await readNumberFormats(file, member(styles), options.signal) : [undefined];
      const sheet = await scanSheet(file, id, member(entry.path), strings ? member(strings) : undefined, formats, dateSystem, options);
      const exceedsEditBudget = viewOnly || exceedsXlsxEditBudget(file.size, expanded, sheet.cells, sheet.formulas);
      let numeric = 0;
      if (!viewOnly && exceedsEditBudget && sheet.range?.startColumn === 0 && sheet.range.endColumn >= 7) {
        for (let i = sheet.range.startColumn; i <= sheet.range.endColumn; i++) numeric += sheet.summary(i).count;
        numeric = Math.max(0, numeric - sheet.formulas);
      }
      return { ...sheet, exceedsEditBudget, compactCandidate: numeric > 0
        && !exceedsXlsxEditBudget(file.size, expanded, sheet.cells, sheet.formulas, numeric),
        rowCalculationCandidate: !viewOnly && exceedsEditBudget && sheet.formulas > 0
          && fitsRowCalculation(file.size, expanded, sheet.cells, sheet.formulas) };
    }
  };
}
