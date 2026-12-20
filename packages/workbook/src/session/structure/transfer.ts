import { mapWorkbookNameReferences, workbookDefinedNameLookup } from "../../formula/names/references";
import type { WorkbookDefinedName } from "../../formula/names/types";
import { rewriteWorkbookTableLaneFormula } from "../../formula/tables/syntax";
import { copyWorkbookCell } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { workbookRangeContains, workbookRangeSize, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import { copyWorkbookCellFormat, resolveWorkbookCellFormat, sourceWorkbookStyleId } from "../../presentation/format";
import type { WorkbookAppearance } from "../../presentation/types";
import { mapWorkbookTransferredAddress, mapWorkbookTransferredRange } from "../../structure/transfer";
import { worksheetWriteRange } from "../../structure/worksheets";
import type { createWorkbookOverlay } from "../overlay";
import type { WorkbookDraftCell, WorkbookDraftSource } from "../types";
import { replaceWorkbookTableFormat } from "./assembly/format";

/** @param range - Checked rectangular operation. @returns Its cells in row order. */
function* addresses(range: WorkbookRange): IterableIterator<WorkbookAddress> {
  for (let row = range.startRow; row <= range.endRow; row++) {
    for (let column = range.startColumn; column <= range.endColumn; column++) yield { sheetId: range.sheetId, row, column };
  }
}

/** @param address - Worksheet point. @returns Its exact write range. */
function point({ sheetId, row, column }: WorkbookAddress): WorkbookRange {
  return { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
}

/** @param overlay - Staged native workbook. @param authority - Format, calculation and authorization ports.
 * @param appearance - Retained style base at current draft positions.
 * @param from - Original source rectangle. @param to - Same-sized destination rectangle.
 * @param rewriteColumns - Formula templates that may reference the moved source.
 * @param names - Definitions available to the formula before the move.
 * @returns Authorized movement and formula ranges. */
export function transferWorkbookCells(overlay: ReturnType<typeof createWorkbookOverlay>, authority: WorkbookDraftSource,
  appearance: WorkbookAppearance | undefined, from: WorkbookRange, to: WorkbookRange,
  rewriteColumns: (rewrite: (formula: string, address: WorkbookAddress) => string) => void,
  names: readonly WorkbookDefinedName[]): readonly WorkbookRange[] {
  const fromName = overlay.sheetName(from.sheetId);
  const toName = overlay.sheetName(to.sheetId);
  if (from.endRow - from.startRow !== to.endRow - to.startRow || from.endColumn - from.startColumn !== to.endColumn - to.startColumn) {
    throw new WorkbookError("invalid-input", "剪切源区域和粘贴目标必须同样大小。");
  }
  if (workbookRangeContains(from, to)) return [];
  if (workbookRangeSize(from) > workbookTransactionCellLimit / 2) throw new WorkbookError("resource-limit", "请选择较小的区域剪切。");
  const scopes = [from, to];
  authority.authorize(scopes);
  const hasLocalNames = from.sheetId !== to.sheetId && names.some(({ scopeSheetId }) =>
    scopeSheetId === from.sheetId || scopeSheetId === to.sheetId);
  const resolve = hasLocalNames ? workbookDefinedNameLookup(names, overlay.worksheetList()) : undefined;

  /** @param address - Current position in retained XLSX styles. @returns Base cell style. */
  function inherited(address: WorkbookAddress) {
    return appearance?.styles[sourceWorkbookStyleId(appearance, address)] ?? appearance?.normal;
  }

  /** @param formula - Authored spreadsheet expression. @param ownerName - Original worksheet.
   * @param nextOwnerName - Destination worksheet. @returns The same references after the move. */
  function rewriteFormula(formula: string, ownerName: string, nextOwnerName: string): string {
    const rewritten = rewriteWorkbookTableLaneFormula(formula, source =>
      authority.rewriteCellMoveReferences({ formula: source, ownerName, nextOwnerName, fromName, toName, from, to }));
    if (!resolve || ownerName === nextOwnerName) return rewritten;

    // A sheet qualifier can retain a local definition. A shadowed global has no unambiguous local spelling.
    return mapWorkbookNameReferences(rewritten, ({ name, qualifier }) => {
      if (qualifier !== undefined) return;
      const before = resolve(name, from.sheetId);
      if (before?.id === resolve(name, to.sheetId)?.id) return;
      if (before?.scopeSheetId === from.sheetId) return `'${fromName.replaceAll("'", "''")}'!${name}`;
      throw new WorkbookError("operation-conflict", "目标工作表的同名定义会改变公式含义，请先调整名称。");
    });
  }

  /** @param input - Captured cell. @param ownerName - Original formula worksheet.
   * @param nextOwnerName - Worksheet where it will calculate. @returns Original or rewritten input. */
  function rewrite(input: WorkbookDraftCell["input"], ownerName: string, nextOwnerName: string) {
    if (input?.kind !== "formula") return input;
    const formula = rewriteFormula(input.formula, ownerName, nextOwnerName);
    return formula === input.formula ? input : copyWorkbookCell({ kind: "formula", formula });
  }

  // Read the whole source before writing the target, including for an overlapping move.
  const moved: WorkbookDraftCell[] = [];
  for (const address of addresses(from)) {
    const original = overlay.get(address);
    const destination = mapWorkbookTransferredAddress(address, from, to);
    const format = appearance
      ? replaceWorkbookTableFormat(inherited(destination), appearance.normal,
        copyWorkbookCellFormat(resolveWorkbookCellFormat(inherited(address), original.format)))
      : original.format;
    moved.push({ address: destination, input: rewrite(original.input, fromName, toName), hyperlink: original.hyperlink, format });
  }

  // Surviving cells may refer to this block from any worksheet. Check their permissions before writing.
  const dependent: WorkbookDraftCell[] = [];
  rewriteColumns((formula, { sheetId }) => {
    const name = overlay.sheetName(sheetId);
    return rewriteFormula(formula, name, name);
  });
  for (const { id, name } of overlay.worksheetList()) {
    for (const { row, column, input } of overlay.inputsInRange(worksheetWriteRange(id))) {
      if (input.kind !== "formula") continue;
      const address = { sheetId: id, row, column };
      const range = point(address);
      if (workbookRangeContains(from, range) || workbookRangeContains(to, range)) continue;
      const replacement = rewrite(input, name, name);
      if (replacement !== input) {
        if (dependent.length >= workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "剪切涉及的公式过多。");
        dependent.push({ ...overlay.get(address), input: replacement });
      }
    }
  }
  const references = dependent.map(({ address }) => point(address));
  authority.authorize(references);
  for (const address of addresses(from)) {
    if (!workbookRangeContains(to, point(address))) overlay.set({ address, input: null, hyperlink: null,
      format: replaceWorkbookTableFormat(inherited(address), appearance?.normal, null) });
  }
  for (const cell of moved) overlay.set(cell);
  for (const cell of dependent) overlay.set(cell);

  // Consult the final anchors, including just-pasted links. A replaced target's old link no longer participates.
  for (const address of overlay.hyperlinkAddresses(({ target }) =>
    target.kind === "worksheet" && workbookRangeContains(from, target.range))) {
    const cell = overlay.get(address);
    const { hyperlink } = cell;
    if (hyperlink?.target.kind !== "worksheet") continue;
    if (references.length >= workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "剪切涉及的关联单元格过多。");
    const range = mapWorkbookTransferredRange(hyperlink.target.range, from, to);
    overlay.set({ ...cell, hyperlink: { ...hyperlink, target: { kind: "worksheet", range } } });
    const anchor = point(address);
    if (!workbookRangeContains(to, anchor)) references.push(anchor);
  }
  return [...scopes, ...references];
}
