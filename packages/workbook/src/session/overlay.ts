import { sameWorkbookCell, sameWorkbookInputValue } from "../model/cell";
import { WorkbookError } from "../model/error";
import { workbookColumns } from "../model/range";
import type { WorkbookAddress, WorkbookCell, WorkbookCellChange, WorkbookRange, WorkbookSnapshot, WorkbookStoredCell } from "../model/types";
import { sameWorkbookCellFormat } from "../presentation/format";
import type { WorkbookCellFormat } from "../presentation/types";
import { sameWorkbookHyperlink } from "../presentation/hyperlink/model";
import type { WorkbookHyperlink } from "../presentation/hyperlink/types";
import type { WorkbookWorksheetIdentity } from "../structure/types";
import type { WorkbookDraftCell, WorkbookDraftSource } from "./types";

/** @param point - Worksheet row and column. @returns Compact key within one sheet. */
export function draftCellKey({ row, column }: Pick<WorkbookAddress, "row" | "column">): number {
  return row * workbookColumns + column;
}

/** @param source - Authorized read-only checkpoint. @param onInputChange - Observes authored input changes.
 * @param checkContentWrite - Optional authority for changes inside generated regions.
 * @param normalizeInput - Optional calculation policy for the next value written at a position.
 * @returns Sparse reversible draft. */
export function createWorkbookOverlay(source: WorkbookDraftSource, onInputChange?: (address: WorkbookAddress, input: WorkbookCell | null) => void,
  checkContentWrite?: (address: WorkbookAddress) => void,
  normalizeInput?: (cell: WorkbookDraftCell, before: WorkbookCell | null, beforeFormat: WorkbookCellFormat | null) => WorkbookCell | null) {
  const sheets = new Map<string, Map<number, WorkbookCellChange>>();
  const created = new Set<string>();
  let order: readonly WorkbookWorksheetIdentity[] | undefined;

  return {
    /** @returns Working sheet order including directory edits within this draft. */
    worksheetList(): readonly WorkbookWorksheetIdentity[] { return order ?? source.worksheetList(); },
    /** @param sheetId - Target address's worksheet. @returns Its name at the current draft position. */
    sheetName(sheetId: string): string {
      if (!order) return source.sheetName(sheetId);
      const identity = order.find(item => item.id === sheetId);
      if (!identity) throw new WorkbookError("unknown-sheet", `Worksheet ${sheetId} does not exist.`);
      return identity.name;
    },
    /** @param id - Proposed identity. @returns Whether the draft has allocated it, including transient sheets. */
    hasCreatedSheet(id: string): boolean { return created.has(id); },
    /** @param next - Detached proposed order. @param addedId - Newly allocated sheet, if this action adds one. */
    setWorksheetList(next: readonly WorkbookWorksheetIdentity[], addedId?: string): void {
      if (addedId !== undefined) created.add(addedId);
      order = next;
    },
    /** @param address - Draft position. @returns Combined input and format including prior commands. */
    get(address: WorkbookAddress): WorkbookDraftCell {
      const change = sheets.get(address.sheetId)?.get(draftCellKey(address));
      const added = created.has(address.sheetId);
      return {
        address,
        input: change ? change.after : added ? null : source.read(address),
        hyperlink: change?.hyperlink ? change.hyperlink.after : added ? null : source.readHyperlink(address),
        format: change?.format ? change.format.after : added ? null : source.readFormat(address)
      };
    },
    /** @param cell - Complete state at this draft position, including a cleared cell. */
    set(cell: WorkbookDraftCell): void {
      const { address, format, hyperlink } = cell;
      const key = draftCellKey(address);
      const cells = sheets.get(address.sheetId) ?? new Map<number, WorkbookCellChange>();
      const prior = cells.get(key);
      const added = created.has(address.sheetId);
      const before = prior ? prior.before : added ? null : source.read(address);
      const beforeLink = prior?.hyperlink ? prior.hyperlink.before : added ? null : source.readHyperlink(address);
      const beforeFormat = prior?.format ? prior.format.before : added ? null : source.readFormat(address);
      const after = normalizeInput ? normalizeInput(cell, prior ? prior.after : before, prior?.format ? prior.format.after : beforeFormat) : cell.input;
      if (checkContentWrite && (!sameWorkbookInputValue(prior ? prior.after : before, after)
        || !sameWorkbookHyperlink(prior?.hyperlink ? prior.hyperlink.after : beforeLink, hyperlink))) checkContentWrite(address);
      if (onInputChange && !sameWorkbookInputValue(prior ? prior.after : before, after)) onInputChange(address, after);
      const sameFormat = sameWorkbookCellFormat(beforeFormat, format);
      const sameLink = sameWorkbookHyperlink(beforeLink, hyperlink);
      if (sameFormat && sameLink && sameWorkbookCell(before, after)) {
        cells.delete(key);
        return;
      }
      cells.set(key, Object.freeze({
        address: prior?.address ?? Object.freeze({ ...address }), before, after,
        ...(!sameFormat && { format: Object.freeze({ before: beforeFormat, after: format }) }),
        ...(!sameLink && { hyperlink: Object.freeze({ before: beforeLink, after: hyperlink }) })
      }));
      sheets.set(address.sheetId, cells);
    },
    /** @returns All sparse updates against the published base, independent of command order. */
    changes(): WorkbookCellChange[] {
      return [...sheets.values()].flatMap(sheet => [...sheet.values()]);
    },
    /** @param matches - Link predicate. @returns Matching anchors in the current draft before any rewrites. */
    *hyperlinkAddresses(matches: (link: WorkbookHyperlink) => boolean): Iterable<WorkbookAddress> {
      const active = new Set((order ?? source.worksheetList()).map(sheet => sheet.id));
      // Snapshot pending anchors before a caller changes committed links in place, so each link moves once.
      const pending: WorkbookAddress[] = [];
      for (const [id, cells] of sheets) {
        if (!active.has(id)) continue;
        for (const { address, hyperlink } of cells.values()) {
          if (hyperlink?.after && matches(hyperlink.after)) pending.push(address);
        }
      }
      for (const address of source.hyperlinkAddresses(matches)) {
        if (active.has(address.sheetId) && !sheets.get(address.sheetId)?.get(draftCellKey(address))?.hyperlink) yield address;
      }
      yield* pending;
    },
    /** @param range - Search rectangle in the draft coordinate space. @returns Nonempty inputs after earlier commands. */
    *inputsInRange(range: WorkbookRange): IterableIterator<WorkbookStoredCell> {
      const { sheetId, startRow, endRow, startColumn, endColumn } = range;
      const original = !created.has(sheetId);
      const changes = sheets.get(sheetId);
      if (original) {
        for (const cell of source.inputsInRange(range)) {
          const change = changes?.get(draftCellKey(cell));
          if (!change) yield cell;
          else if (change.after) yield { row: cell.row, column: cell.column, input: change.after };
        }
      }
      for (const change of changes?.values() ?? []) {
        const { row, column } = change.address;
        if (change.after && row >= startRow && row <= endRow && column >= startColumn && column <= endColumn && !change.before) {
          yield { row, column, input: change.after };
        }
      }
    },
    /** @param snapshot - Published inputs. @param identities - Order to enumerate, including any pending removals.
     * @returns Populated cells and formatted blanks at the current draft coordinates. */
    *worksheets(snapshot: WorkbookSnapshot = source.snapshot(), identities: readonly WorkbookWorksheetIdentity[] = order ?? snapshot.sheets) {
      const originals = new Map(snapshot.sheets.map(sheet => [sheet.id, sheet]));
      for (const { id, name } of identities) {
        const original = originals.get(id);
        const entries = new Map<number, WorkbookDraftCell>();
        for (const { row, column, input } of original?.cells ?? []) {
          entries.set(draftCellKey({ row, column }), { address: { sheetId: id, row, column }, input, format: null, hyperlink: null });
        }
        for (const { row, column, format } of original?.formats ?? []) {
          const key = draftCellKey({ row, column });
          entries.set(key, { address: { sheetId: id, row, column }, input: entries.get(key)?.input ?? null, format, hyperlink: null });
        }
        for (const { row, column, hyperlink } of original?.hyperlinks ?? []) {
          const key = draftCellKey({ row, column });
          const cell = entries.get(key);
          entries.set(key, { address: { sheetId: id, row, column }, input: cell?.input ?? null, format: cell?.format ?? null, hyperlink });
        }
        for (const [key, change] of sheets.get(id) ?? []) {
          const cell = entries.get(key);
          const format = change.format ? change.format.after : cell?.format ?? null;
          const hyperlink = change.hyperlink ? change.hyperlink.after : cell?.hyperlink ?? null;
          if (change.after || format || hyperlink) entries.set(key, { address: change.address, input: change.after, format, hyperlink });
          else entries.delete(key);
        }
        yield { id, name, entries };
      }
    }
  };
}
