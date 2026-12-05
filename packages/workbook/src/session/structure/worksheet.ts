import { v4 as uuidv4 } from "uuid";
import { copyWorkbookReconciliationRule } from "../../data/assembly/reconciliation/rule";
import { copyWorkbookCell } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { copyWorkbookDashboard, workbookDashboardRanges } from "../../presentation/dashboard/model";
import type { WorkbookRange, WorkbookSnapshot } from "../../model/types";
import { copyWorkbookPositionEdit, workbookPositionEdits, workbookPositionLog } from "../../structure/positions";
import type { WorkbookPositionEdit, WorkbookWorksheetAction, WorkbookWorksheetChange, WorkbookWorksheetFormulaChange, WorkbookWorksheetIdentity } from "../../structure/types";
import { isWorkbookWorksheetVisible, validateWorkbookWorksheetName, validateWorksheetId, workbookWorksheetLocation,
  workbookWorksheetTabColor, worksheetWriteRange } from "../../structure/worksheets";
import type { createWorkbookOverlay } from "../overlay";
import type { WorkbookDraftSource } from "../types";
import { editWorkbookDashboardWorksheet } from "./dashboard";

/** @param identities - Working sheet names. @param base - Source name when duplicating.
 * @returns A conventional new worksheet or copy name that fits the Excel limit. */
function defaultName(identities: readonly WorkbookWorksheetIdentity[], base?: string): string {
  const names = new Set(identities.map(sheet => sheet.name.toUpperCase()));
  for (let index = base === undefined ? 1 : 2; ; index++) {
    const suffix = base === undefined ? String(index) : ` (${index})`;
    const candidate = (base ?? "Sheet").slice(0, 31 - suffix.length) + suffix;
    if (!names.has(candidate.toUpperCase())) return candidate;
  }
}

/** @param name - Desired authored name. @param directory - Working sheet list. @param exclude - Sheet retaining its identity. */
function checkName(name: string, directory: readonly WorkbookWorksheetIdentity[], exclude?: string): void {
  validateWorkbookWorksheetName(name);
  if (directory.some(sheet => sheet.id !== exclude && sheet.name.toUpperCase() === name.toUpperCase())) {
    throw new WorkbookError("invalid-input", `A worksheet named "${name}" already exists.`);
  }
}

/** @param overlay - Isolated draft. @param source - Policy, formula and snapshot services.
 * @param action - Validated command. @param sheetId - Target sheet or anchor.
 * @param positions - Earlier positional edits in this same transaction. @param scopes - Authorized write scopes accumulated by the draft.
 * @param preserveFormulaText - Blank insertion used by a table assembly batch, with unchanged reference text.
 * @returns Directory action with reversible locations, or undefined when the request is already satisfied. */
export function applyWorksheetToDraft(
  overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource, action: WorkbookWorksheetAction, sheetId: string,
  positions: readonly WorkbookPositionEdit[], scopes: WorkbookRange[], preserveFormulaText = false
): WorkbookWorksheetChange | undefined {
  if (source.worksheetRestriction) throw new WorkbookError("command-unavailable", source.worksheetRestriction);
  if (action.kind === "dashboard") return editWorkbookDashboardWorksheet(overlay, source, sheetId, action.edit, scopes);
  const directory = overlay.worksheetList();
  const index = directory.findIndex(sheet => sheet.id === sheetId);
  const selected = directory[index];
  if (!selected) throw new WorkbookError("unknown-sheet", `Worksheet ${sheetId} does not exist.`);
  const before = workbookWorksheetLocation(selected, index);
  const order = [...directory];
  let added: WorkbookWorksheetIdentity | undefined;
  let snapshot: WorkbookSnapshot | undefined;
  let change: WorkbookWorksheetChange;
  let rewrite: WorkbookWorksheetFormulaChange = { kind: "order" };

  if (action.kind === "insert" || action.kind === "duplicate") {
    const id = action.newSheetId ?? uuidv4();
    validateWorksheetId(id);
    if (source.hasWorksheetId(id) || overlay.hasCreatedSheet(id)) {
      throw new WorkbookError("operation-conflict", "This worksheet identity has already been used. Allocate a fresh UUID.");
    }
    const name = action.name ?? defaultName(directory, action.kind === "duplicate" ? selected.name : undefined);
    checkName(name, directory);
    const scope = worksheetWriteRange(id);
    const definition = action.kind === "duplicate" ? selected.dashboard : action.dashboard;
    const dashboard = definition && copyWorkbookDashboard(definition, directory, id);
    const ranges = [scope, ...workbookDashboardRanges(dashboard)];
    if (action.kind === "duplicate") ranges.push(worksheetWriteRange(sheetId));
    source.authorize(ranges);
    scopes.push(...ranges);
    if (action.kind === "duplicate") snapshot = source.snapshot();
    const origin = snapshot ? {
      sheetId: selected.origin?.sheetId ?? selected.id,
      axisSplices: Object.freeze([]),
      ...workbookPositionLog([
        ...workbookPositionEdits(selected.origin),
        ...workbookPositionEdits(snapshot).filter(edit => edit.sheetId === sheetId),
        ...positions.filter(edit => edit.sheetId === sheetId)
      ].map(edit => copyWorkbookPositionEdit(edit, id)))
    } : undefined;
    const tabColor = action.kind === "duplicate" ? selected.tabColor : undefined;
    const rule = action.kind === "duplicate" ? selected.reconciliationRule : action.reconciliationRule;
    const reconciliationRule = rule && copyWorkbookReconciliationRule(rule);
    added = Object.freeze({ id, name, ...(dashboard && { dashboard }), ...(origin && { origin: Object.freeze(origin) }),
      ...(tabColor && { tabColor }), ...(reconciliationRule && { reconciliationRule }) });
    order.splice(index + 1, 0, added);
    change = { sheetId: id, ...(origin && { sourceSheetId: sheetId }), before: null, after: workbookWorksheetLocation(added, index + 1) };
  } else {
    const scope = worksheetWriteRange(sheetId);
    let after = before;
    if (action.kind === "rename") {
      if (action.name === selected.name) return;
      checkName(action.name, directory, sheetId);
      rewrite = { kind: "rename", from: selected.name, to: action.name };
      order[index] = Object.freeze({ ...selected, name: action.name });
      after = Object.freeze({ ...before, name: action.name });
    } else if (action.kind === "move") {
      if (!Number.isSafeInteger(action.position) || action.position < 1 || action.position > directory.length) {
        throw new WorkbookError("invalid-input", "Choose a worksheet position within the current workbook.");
      }
      const destination = action.position - 1;
      if (destination === index) return;
      order.splice(index, 1);
      order.splice(destination, 0, selected);
      after = Object.freeze({ ...before, index: destination });
    } else if (action.kind === "visibility") {
      if (selected.visibility === "veryHidden") throw new WorkbookError("invalid-input", "This very hidden worksheet keeps its imported visibility.");
      if ((selected.visibility ?? "visible") === action.visibility) return;
      if (action.visibility === "hidden" && !directory.some(sheet => sheet.id !== sheetId && isWorkbookWorksheetVisible(sheet))) {
        throw new WorkbookError("invalid-input", "Keep at least one visible worksheet in the workbook.");
      }
      const { visibility: _, ...identity } = selected;
      order[index] = Object.freeze({ ...identity, ...(action.visibility === "hidden" && { visibility: action.visibility }) });
      after = workbookWorksheetLocation(order[index]!, index);
    } else if (action.kind === "tabColor") {
      const { tabColor: previous, ...identity } = selected;
      const tabColor = workbookWorksheetTabColor(action.color ?? undefined);
      if (previous === tabColor) return;
      order[index] = Object.freeze({ ...identity, ...(tabColor && { tabColor }) });
      after = workbookWorksheetLocation(order[index]!, index);
    } else {
      if (isWorkbookWorksheetVisible(selected) && !directory.some(sheet => sheet.id !== sheetId && isWorkbookWorksheetVisible(sheet))) {
        throw new WorkbookError("invalid-input", "Keep at least one visible worksheet in the workbook.");
      }
      order.splice(index, 1);
      rewrite = { kind: "delete", from: selected.name };
    }
    source.authorize([scope]);
    scopes.push(scope);
    change = { sheetId, before, after: action.kind === "delete" ? null : after };
  }

  overlay.setWorksheetList(Object.freeze(order), added?.id);
  if (action.kind === "visibility" || action.kind === "tabColor") return Object.freeze(change);
  // Adding a blank sheet leaves existing reference text in place; the staged workbook recalculates in the new order.
  if (action.kind === "insert" && preserveFormulaText) return Object.freeze(change);
  snapshot ??= source.snapshot();
  // Every reference is evaluated against the same pre-operation worksheet names and coordinates.
  const formulas = new Map<string, string>();
  for (const sheet of overlay.worksheets(snapshot, directory)) {
    for (const data of sheet.entries.values()) {
      if (sheet.id === sheetId && action.kind === "delete") {
        overlay.set({ address: data.address, input: null, format: null, hyperlink: null });
        continue;
      }
      const { address, input, hyperlink } = data;
      if (added && sheet.id === sheetId && action.kind === "duplicate") {
        overlay.set({ ...data, address: { ...address, sheetId: added.id } });
      }
      if (action.kind === "delete" && hyperlink?.target.kind === "worksheet" && hyperlink.target.range.sheetId === sheetId) {
        overlay.set({ ...data, hyperlink: null });
        scopes.push(Object.freeze({ sheetId: address.sheetId, startRow: address.row, endRow: address.row,
          startColumn: address.column, endColumn: address.column }));
      }
      if (input?.kind !== "formula") continue;
      let revised = formulas.get(input.formula);
      if (revised === undefined) {
        revised = source.rewriteWorksheetReferences(input.formula, rewrite);
        formulas.set(input.formula, revised);
      }
      if (revised === input.formula) continue;
      overlay.set({ ...overlay.get(address), input: copyWorkbookCell({ kind: "formula", formula: revised }) });
      if (sheet.id !== sheetId) {
        scopes.push(Object.freeze({ sheetId: address.sheetId, startRow: address.row, endRow: address.row,
          startColumn: address.column, endColumn: address.column }));
      }
    }
  }
  return Object.freeze(change);
}
