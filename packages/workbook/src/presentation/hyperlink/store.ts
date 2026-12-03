import { WorkbookError } from "../../model/error";
import { validateWorkbookAddress, workbookColumns } from "../../model/range";
import type { WorkbookAddress, WorkbookCellChange, WorkbookPresentationMetadata, WorkbookSnapshot } from "../../model/types";
import type { WorkbookDefinedName } from "../../formula/names/types";
import { copyWorkbookHyperlink, sameWorkbookHyperlink, workbookHyperlinkLimit } from "./model";
import type { WorkbookHyperlink } from "./types";

/** @param address - Cell coordinate in one worksheet. @returns The sparse index key. */
function linkKey({ row, column }: Pick<WorkbookAddress, "row" | "column">): number {
  return row * workbookColumns + column;
}

/** @param initial - Workbook checkpoint. @returns Sparse hyperlink authority for reads and committed cell patches. */
export function createWorkbookHyperlinkStore(initial: WorkbookSnapshot) {
  const sheets = new Map<string, Map<number, WorkbookHyperlink>>();
  const initialIds = new Set(initial.sheets.map(sheet => sheet.id));
  const initialNames = new Set(initial.definedNames?.map(name => name.id));
  for (const { id, hyperlinks } of initial.sheets) {
    if (!hyperlinks?.length) continue;
    if (hyperlinks.length > workbookHyperlinkLimit) throw countError();
    const links = new Map<number, WorkbookHyperlink>();
    for (const { row, column, hyperlink } of hyperlinks) {
      validateWorkbookAddress({ row, column });
      const key = linkKey({ row, column });
      if (links.has(key)) throw new WorkbookError("invalid-input", "A worksheet has multiple links at the same cell.");
      links.set(key, supportedLink(hyperlink, initialIds, initialNames));
    }
    sheets.set(id, links);
  }

  /** @param address - Committed worksheet coordinates. @returns Link definition or null. */
  function get(address: WorkbookAddress): WorkbookHyperlink | null {
    return sheets.get(address.sheetId)?.get(linkKey(address)) ?? null;
  }

  return {
    get,
    /** @param names - Retired name IDs. @returns Only sparse source cells whose links refer to these definitions. */
    *addressesForNames(names: ReadonlySet<string>): Iterable<WorkbookAddress> {
      for (const [sheetId, links] of sheets) {
        for (const [key, { target }] of links) {
          if (target.kind === "definedName" && names.has(target.nameId)) {
            yield { sheetId, row: Math.floor(key / workbookColumns), column: key % workbookColumns };
          }
        }
      }
    },
    /** @param changes - Published revision's proposed cells. @param worksheetIds - Current sheet order after the revision.
     * @param names - Definitions available in the same revision.
     * @returns Link publication, when the revision changed any links. */
    stage(changes: readonly WorkbookCellChange[], worksheetIds: readonly { readonly id: string }[],
      names: readonly WorkbookDefinedName[]): (() => void) | undefined {
      const updates = changes.filter(change => change.hyperlink !== undefined);
      if (!updates.length) return;
      const ids = new Set(worksheetIds.map(sheet => sheet.id));
      const nameIds = new Set(names.map(name => name.id));
      const counts = new Map<string, number>();
      const pending = updates.map(({ address, hyperlink }) => {
        const { sheetId } = address;
        const { before, after } = hyperlink!;
        if (!sameWorkbookHyperlink(get(address), before) || after && !ids.has(sheetId)) {
          throw new WorkbookError("stale-revision", "The hyperlink no longer matches the workbook's current cell.");
        }
        const count = counts.get(sheetId) ?? sheets.get(sheetId)?.size ?? 0;
        counts.set(sheetId, count + Number(Boolean(after)) - Number(Boolean(before)));
        return { sheetId, key: linkKey(address), after: after && supportedLink(after, ids, nameIds) };
      });
      if ([...counts.values()].some(size => size > workbookHyperlinkLimit)) throw countError();
      return () => {
        for (const { sheetId, key, after } of pending) {
          const links = sheets.get(sheetId);
          if (after) {
            const active = links ?? new Map<number, WorkbookHyperlink>();
            active.set(key, after);
            sheets.set(sheetId, active);
          } else if (links?.delete(key) && !links.size) sheets.delete(sheetId);
        }
      };
    },
    /** @param snapshot - Committed workbook contents. @returns Checkpoint with links in stable worksheet order. */
    checkpoint<Checkpoint extends WorkbookPresentationMetadata>(snapshot: Checkpoint): Checkpoint {
      if (!sheets.size) return snapshot;
      return { ...snapshot, sheets: snapshot.sheets.map(sheet => {
        const links = sheets.get(sheet.id);
        if (!links) return sheet;
        const hyperlinks = [...links].sort(([a], [b]) => a - b)
          .map(([key, hyperlink]) => ({ row: Math.floor(key / workbookColumns), column: key % workbookColumns, hyperlink }));
        return { ...sheet, hyperlinks };
      }) };
    }
  };
}

/** @param hyperlink - Requested or saved link. @param ids - Live workbook sheets. @param names - Workbook name IDs.
 * @returns Position-safe link. */
function supportedLink(hyperlink: WorkbookHyperlink, ids: ReadonlySet<string>, names: ReadonlySet<string>): WorkbookHyperlink {
  const value = copyWorkbookHyperlink(hyperlink);
  if (value.target.kind === "worksheet" && !ids.has(value.target.range.sheetId)) {
    throw new WorkbookError("unknown-sheet", "The hyperlink's destination worksheet does not exist.");
  }
  if (value.target.kind === "definedName" && !names.has(value.target.nameId)) {
    throw new WorkbookError("invalid-input", "The hyperlink's defined name does not exist.");
  }
  return value;
}

/** @returns An error for a worksheet exceeding native hyperlink capacity. */
function countError(): WorkbookError {
  return new WorkbookError("resource-limit", "A worksheet can contain at most " + workbookHyperlinkLimit + " hyperlinks.");
}
