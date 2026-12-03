import { parseWorkbookNameRange } from "../../../formula/names/target";
import { WorkbookError } from "../../../model/error";
import { workbookRangeContains, workbookRangesOverlap, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../../model/types";
import type { WorkbookSheetAppearance } from "../../../presentation/types";
import { captureWorkbookAxisCopyLayout } from "../../../structure/copy/appearance";
import { freezeWorkbookAxisCopy } from "../../../structure/copy/contract";
import { mapWorkbookAddress, validateWorkbookAxisSplice } from "../../../structure/map";
import { workbookRangeAxisSpan } from "../../../structure/move";
import type { WorkbookAxisCopySource, WorkbookAxisSplice } from "../../../structure/types";
import type { createWorkbookOverlay } from "../../overlay";
import type { WorkbookDraftSource } from "../../types";
import { prepareWorkbookAxisSplice } from "../axis";
import { workbookDimensionScope } from "../layout/dimensions";
import type { WorkbookAxisCopyPlan } from "./types";

/** @param target - Row or column before which to insert. @param axis - Copied axis. @param from - User-supplied source.
 * @param overlay - Current draft sheets. @param workbook - Permission, formulas and source-file authority.
 * @param layouts - Retained appearance at this step. @returns An authorized, detached structural copy. */
export function prepareWorkbookAxisCopy(target: WorkbookRange, axis: WorkbookAxisSplice["axis"], from: WorkbookAxisCopySource,
  overlay: ReturnType<typeof createWorkbookOverlay>, workbook: WorkbookDraftSource,
  layouts: ReadonlyMap<string, WorkbookSheetAppearance>): WorkbookAxisCopyPlan {
  const sheetId = from.sheetId ?? target.sheetId;
  overlay.sheetName(sheetId);
  const { range, wholeAxis } = parseWorkbookNameRange(sheetId, from.range);
  if (wholeAxis && wholeAxis !== axis) throw new WorkbookError("invalid-input", "请选择与目标相同方向的源行列。");
  const source = workbookDimensionScope(range, axis);
  const { first, last } = workbookRangeAxisSpan(source, axis);
  const { splice, scope } = prepareWorkbookAxisSplice(target, axis, "insert", "before", overlay, workbook, last - first + 1);
  const { index, count } = splice;
  const destination = axis === "row" ? { ...scope, endRow: index + count - 1 } : { ...scope, endColumn: index + count - 1 };
  const layout = captureWorkbookAxisCopyLayout(layouts.get(sheetId) ?? workbook.appearance()?.sheets.get(sheetId), source, splice);
  const copied = { ...splice, copy: { sheetId, index: first, layout } };
  validateWorkbookAxisSplice(copied);
  return { source, destination, scope, splice: Object.freeze({ ...copied, copy: freezeWorkbookAxisCopy(copied.copy) }) };
}

/** @param range - Existing object or rule range. @param plan - Authorized copy.
 * @returns The part inside the source bounds. */
export function workbookAxisCopyIntersection(range: WorkbookRange, { source }: WorkbookAxisCopyPlan): WorkbookRange | null {
  if (!workbookRangesOverlap(range, source)) return null;
  return { sheetId: source.sheetId, startRow: Math.max(source.startRow, range.startRow), endRow: Math.min(source.endRow, range.endRow),
    startColumn: Math.max(source.startColumn, range.startColumn), endColumn: Math.min(source.endColumn, range.endColumn) };
}

/** @param range - Part of the source before the insertion. @param plan - Source and destination bands. @returns The copied range. */
export function workbookAxisCopyRange(range: WorkbookRange, { source, destination }: WorkbookAxisCopyPlan): WorkbookRange {
  const row = destination.startRow - source.startRow, column = destination.startColumn - source.startColumn;
  return { sheetId: destination.sheetId, startRow: range.startRow + row, endRow: range.endRow + row,
    startColumn: range.startColumn + column, endColumn: range.endColumn + column };
}

/** @param address - Existing source point. @param plan - Copying a whole band. @returns Its location in the copied band. */
export function workbookAxisCopyAddress(address: WorkbookAddress, { source, destination }: WorkbookAxisCopyPlan): WorkbookAddress {
  return { sheetId: destination.sheetId, row: address.row + destination.startRow - source.startRow,
    column: address.column + destination.startColumn - source.startColumn };
}

/** @param plan - Prepared copy. @param overlay - Pre-insertion sparse values, styles and hyperlinks.
 * @returns Source positions to read after the splice has rewritten the original inputs. */
export function captureWorkbookAxisCopyCells(plan: WorkbookAxisCopyPlan, overlay: ReturnType<typeof createWorkbookOverlay>): readonly WorkbookAddress[] {
  const { sheetId } = plan.source;
  const stored = overlay.worksheets(undefined, [{ id: sheetId, name: overlay.sheetName(sheetId) }]).next();
  if (stored.done) return [];
  const cells: WorkbookAddress[] = [];
  for (const { address } of stored.value.entries.values()) {
    const { row, column } = address;
    if (!workbookRangeContains(plan.source, { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column })) continue;
    cells.push(address);
    if (cells.length > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "复制的单元格超过单次工作簿修改上限。");
  }
  return cells;
}

/** @param plan - Source geometry before insertion. @param cells - Sparse captured positions.
 * @param overlay - Draft after the normal axis splice. @param translate - Workbook's relative formula translator. */
export function writeWorkbookAxisCopiedCells(plan: WorkbookAxisCopyPlan, cells: readonly WorkbookAddress[],
  overlay: ReturnType<typeof createWorkbookOverlay>, translate: WorkbookDraftSource["translate"]): void {
  // The original positions now contain structurally rewritten formulas. The new gap is disjoint from every original.
  for (const source of cells) {
    const current = mapWorkbookAddress(source, plan.splice)!;
    const address = workbookAxisCopyAddress(source, plan);
    const { input, format, hyperlink } = overlay.get(current);
    const formula = input?.kind === "formula" ? translate(input.formula, address.row - current.row, address.column - current.column) : undefined;
    overlay.set({ address, input: formula === undefined ? input : { kind: "formula", formula }, format, hyperlink });
  }
}
