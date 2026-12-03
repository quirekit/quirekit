import { v4 as uuidv4 } from "uuid";
import { copyWorkbookDefinedNames, sameWorkbookDefinedName } from "../../formula/names/model";
import { mapWorkbookNameReferences, workbookDefinedNameLookup } from "../../formula/names/references";
import type { WorkbookDefineNameOptions, WorkbookDefinedName, WorkbookDefinedNameChange, WorkbookDefinedNameTarget } from "../../formula/names/types";
import { WorkbookError } from "../../model/error";
import { copyWorkbookCell } from "../../model/cell";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import { mapWorkbookShiftReference } from "../../structure/cell-shift";
import { mapWorkbookMovedReference, WorkbookAxisMoveConfirmationRequired } from "../../structure/move";
import { mapWorkbookRange } from "../../structure/map";
import type { WorkbookAxisMove, WorkbookAxisSplice, WorkbookCellShift } from "../../structure/types";
import { worksheetWriteRange } from "../../structure/worksheets";
import type { createWorkbookOverlay } from "../overlay";
import type { WorkbookDraftSource } from "../types";
import type { createWorkbookConditionalDraft } from "./conditional";
import type { createWorkbookValidationDraft } from "./validation/draft";

/** @param overlay - Draft inputs and directory. @param source - Committed catalog and write permission.
 * @param scopes - Expanded authorization checked again at publication. @param renameValidationNames - Rewrites scoped list names.
 * @param rewriteConditionalFormulas - Rewrites references in existing condition formulas.
 * @returns Defined names maintained inside this edit. */
export function createWorkbookNamesDraft(overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource, scopes: WorkbookRange[],
  renameValidationNames: ReturnType<typeof createWorkbookValidationDraft>["renameNames"],
  rewriteConditionalFormulas: ReturnType<typeof createWorkbookConditionalDraft>["rewriteFormulas"]) {
  const original = source.definedNames();
  let current = original;
  let authorized = false;

  /** Checks workbook-wide write permission because any sheet can reference a defined name. */
  function authorize(): void {
    if (authorized) return;
    const ranges = overlay.worksheetList().filter(sheet => !overlay.hasCreatedSheet(sheet.id)).map(sheet => worksheetWriteRange(sheet.id));
    source.authorize(ranges);
    for (const range of ranges) scopes.push(range);
    authorized = true;
  }

  /** @param before - Name from the preceding draft. @param after - Updated spelling. @param next - Checked catalog after the edit. */
  function rename(before: WorkbookDefinedName, after: WorkbookDefinedName, next: readonly WorkbookDefinedName[]): void {
    const directory = overlay.worksheetList();
    const oldName = before.name.toUpperCase(), newName = after.name.toUpperCase();
    const prior = workbookDefinedNameLookup(current, directory), updated = workbookDefinedNameLookup(next, directory);
    /** @param name - Referenced spelling. @param owner - Its context worksheet. @param qualifier - Explicit local scope.
     * @param locals - Active formula parameters. @returns Replacement for references bound to the renamed definition. */
    function rewrite(name: string, owner: string, qualifier?: string, locals?: ReadonlySet<string>): string | undefined {
      const spelling = name.toUpperCase();
      if (spelling !== oldName && spelling !== newName) return;
      const definition = prior(name, owner, qualifier);
      const replace = definition?.id === before.id;
      const destination = updated(replace ? after.name : name, owner, qualifier);
      if (replace && (destination?.id !== before.id || qualifier === undefined && locals?.has(newName))
        || !replace && definition && destination?.id === before.id) {
        throw new WorkbookError("invalid-input", "The new spelling would change another scoped reference. Choose a different name.");
      }
      if (replace) return after.name;
    }
    /** @param formula - Original expression. @param owner - Sheet using it. @returns References spelling the same definition in the new catalog. */
    function rewriteFormula(formula: string, owner: string): string {
      const folded = formula.toUpperCase();
      if (!folded.includes(oldName) && !folded.includes(newName)) return formula;
      return mapWorkbookNameReferences(formula, ref => {
        const replacement = rewrite(ref.name, owner, ref.qualifier, ref.locals);
        if (replacement !== undefined) return formula.slice(ref.start, ref.nameStart) + replacement;
      });
    }
    // Resolve in the old scope before editing references. Strings and local parameters belong to the formula.
    for (const { id, entries } of overlay.worksheets(source.snapshot(), directory)) {
      for (const cell of entries.values()) {
        if (cell.input?.kind !== "formula") continue;
        const { formula } = cell.input;
        const result = rewriteFormula(formula, id);
        if (formula !== result) overlay.set({ ...cell, input: copyWorkbookCell({ kind: "formula", formula: result }) });
      }
    }
    renameValidationNames((source, owner) => rewrite(source.name, owner, source.scopeSheetId && overlay.sheetName(source.scopeSheetId)), rewriteFormula);
    rewriteConditionalFormulas(rewriteFormula);
  }

  /** @param removed - Named references being retired in this transaction. */
  function removeLinks(removed: ReadonlySet<string>): void {
    if (!removed.size) return;
    const activeSheets = new Set(overlay.worksheetList().map(sheet => sheet.id));
    const affected: WorkbookRange[] = [];
    const pending = overlay.changes();
    /** @param address - Source cell carrying a committed or draft link. */
    function clear(address: WorkbookAddress): void {
      const cell = overlay.get(address);
      const target = cell.hyperlink?.target;
      if (target?.kind !== "definedName" || !removed.has(target.nameId)) return;
      const { sheetId, row, column } = address;
      affected.push({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column });
      overlay.set({ ...cell, hyperlink: null });
    }
    // Only link anchors matter. Include links added or moved by earlier commands in the same draft.
    for (const address of source.namedLinkAddresses(removed)) {
      if (activeSheets.has(address.sheetId)) clear(address);
    }
    for (const { address, hyperlink } of pending) {
      if (hyperlink?.after && activeSheets.has(address.sheetId)) clear(address);
    }
    if (affected.length) {
      source.authorize(affected);
      scopes.push(...affected);
    }
  }

  return {
    /** @returns Name definitions after earlier commands in this draft. */
    read: () => current,
    /** @param options - User or SDK definition. @param range - Target if the definition references a range. @returns Whether the catalog changed. */
    define(options: WorkbookDefineNameOptions, range: WorkbookRange): boolean {
      const prior = current.find(name => name.id === options.id);
      if (prior && prior.scopeSheetId !== options.scopeSheetId) throw new WorkbookError("invalid-input", "The scope of an existing name is fixed.");
      const { id, name, scopeSheetId, comment, value, wholeAxis, spill } = options;
      if (spill && (value !== undefined || wholeAxis)) throw new WorkbookError("invalid-input", "A dynamic name requires one source cell.");
      const target: WorkbookDefinedNameTarget = value !== undefined ? { kind: "value", value }
        : { kind: "range", range, ...(wholeAxis && { wholeAxis }), ...(spill && { spill }) };
      const proposed = { id, name, scopeSheetId, comment, target, hidden: prior?.hidden };
      const next = copyWorkbookDefinedNames(prior ? current.map(entry => entry.id === id ? proposed : entry) : [...current, proposed], overlay.worksheetList());
      const after = next.find(entry => entry.id === id)!;
      if (prior && sameWorkbookDefinedName(prior, after)) return false;
      authorize();
      if (prior && prior.name !== after.name) rename(prior, after, next);
      current = next;
      return true;
    },
    /** @param id - Existing name to remove. */
    remove(id: string): void {
      if (!current.some(name => name.id === id)) throw new WorkbookError("invalid-input", "The defined name no longer exists.");
      authorize();
      removeLinks(new Set([id]));
      current = current.filter(name => name.id !== id);
    },
    /** @param splice - Validated worksheet coordinate edit. */
    relocate(splice: WorkbookAxisSplice): void {
      current = current.map(name => {
        const { target } = name;
        if (target.kind !== "range" || target.range.sheetId !== splice.sheetId
          || target.wholeAxis !== undefined && target.wholeAxis !== splice.axis) return name;
        const next = mapWorkbookRange(target.range, splice);
        return { ...name, target: next ? { ...target, range: next } : { kind: "error" } };
      });
    },
    /** @param shift - Regional movement of explicit named references. */
    shift(shift: WorkbookCellShift): void {
      current = current.map(name => {
        const { target } = name;
        if (target.kind !== "range" || target.wholeAxis) return name;
        const next = mapWorkbookShiftReference(target.range, shift);
        if (next === target.range) return name;
        return { ...name, target: next ? { ...target, range: next } : { kind: "error" } };
      });
    },
    /** @param move - Whole-axis move on an existing worksheet. @param replace - Whether targets can become invalid. */
    move(move: WorkbookAxisMove, replace: boolean): void {
      current = current.map(name => {
        const { target } = name;
        if (target.kind !== "range" || target.wholeAxis && target.wholeAxis !== move.axis) return name;
        const next = mapWorkbookMovedReference(target.range, move);
        if (next === target.range) return name;
        if (!next && !replace) throw new WorkbookAxisMoveConfirmationRequired("移动会使指向目标的名称失效。请确认后再移动。");
        return { ...name, target: next ? { ...target, range: next } : { kind: "error" } };
      });
    },
    /** @param sheetId - Removed worksheet identity. */
    removeWorksheet(sheetId: string): void {
      removeLinks(new Set(current.filter(name => name.scopeSheetId === sheetId).map(name => name.id)));
      current = current.filter(name => name.scopeSheetId !== sheetId).map(name =>
        name.target.kind === "range" && name.target.range.sheetId === sheetId ? { ...name, target: { kind: "error" } } : name);
    },
    /** @param sheetId - Original worksheet. @param copyId - New worksheet identity. */
    duplicateWorksheet(sheetId: string, copyId: string): void {
      const identities = new Map<string, string>();
      const copies = current.filter(name => name.scopeSheetId === sheetId).map(name => {
        const target = name.target.kind === "range" && name.target.range.sheetId === sheetId
          ? { ...name.target, range: { ...name.target.range, sheetId: copyId } } : name.target;
        const id = uuidv4();
        identities.set(name.id, id);
        return { ...name, id, scopeSheetId: copyId, target };
      });
      if (!copies.length) return;
      current = copyWorkbookDefinedNames([...current, ...copies], overlay.worksheetList());
      for (const { address, hyperlink } of overlay.changes()) {
        const link = hyperlink?.after;
        if (address.sheetId !== copyId || link?.target.kind !== "definedName") continue;
        const nameId = identities.get(link.target.nameId);
        if (nameId) overlay.set({ ...overlay.get(address), hyperlink: { ...link, target: { kind: "definedName", nameId } } });
      }
    },
    /** @returns Sparse, reversible changes, including relocation of any surviving definitions. */
    changes(): readonly WorkbookDefinedNameChange[] {
      if (current === original) return [];
      const before = new Map(original.map(name => [name.id, name]));
      const after = new Map(copyWorkbookDefinedNames(current, overlay.worksheetList()).map(name => [name.id, name]));
      return Object.freeze([...new Set([...before.keys(), ...after.keys()])].flatMap(id => {
        const prior = before.get(id) ?? null, next = after.get(id) ?? null;
        return sameWorkbookDefinedName(prior, next) ? [] : [Object.freeze({ id, before: prior, after: next })];
      }));
    }
  };
}
