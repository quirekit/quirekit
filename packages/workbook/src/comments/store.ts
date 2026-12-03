import { WorkbookError } from "../model/error";
import { indexWorkbookRanges } from "../model/range-index";
import { workbookColumns } from "../model/range";
import type { WorkbookAddress, WorkbookRange } from "../model/types";
import type { WorkbookWorksheetIdentity } from "../structure/types";
import { copyWorkbookCommentThread, sameWorkbookCommentThread } from "./model";
import { workbookCommentRange } from "./range";
import type { WorkbookCommentChange, WorkbookCommentThread } from "./types";

/** @param cell - Zero-based worksheet coordinate. @returns Safe sparse index within a sheet. */
export function workbookCommentCellKey(cell: WorkbookAddress): number {
  return cell.row * workbookColumns + cell.column;
}

/** @param threads - Canonical discussions. @param sheets - Current sheet directory. @returns Validated sparse location indexes. */
function indexThreads(threads: readonly WorkbookCommentThread[], sheets: readonly Pick<WorkbookWorksheetIdentity, "id">[]) {
  const valid = new Set(sheets.map(sheet => sheet.id));
  const ids = new Set<string>();
  const at = new Map<string, Map<number, WorkbookCommentThread>>();
  for (const thread of threads) {
    const sheet = at.get(thread.cell.sheetId) ?? new Map();
    const key = workbookCommentCellKey(thread.cell);
    if (!valid.has(thread.cell.sheetId) || sheet.has(key)) throw new WorkbookError("invalid-input", "同一单元格只能有一个评论线程。");
    for (const message of thread.messages) {
      if (ids.has(message.id)) throw new WorkbookError("invalid-input", "工作簿包含重复的评论标识。");
      ids.add(message.id);
    }
    sheet.set(key, thread);
    at.set(thread.cell.sheetId, sheet);
  }
  const ranges = new Map([...at].map(([sheetId, entries]) => {
    const ordered = [...entries.values()].map(thread => ({ thread, range: workbookCommentRange(thread) }))
      .sort((a, b) => a.range.startRow - b.range.startRow || a.range.startColumn - b.range.startColumn);
    return [sheetId, indexWorkbookRanges(ordered, entry => entry.range)];
  }));
  return { at, ranges };
}

/** @param initial - Committed discussion baseline. @param directory - Initial worksheet directory.
 * @returns Read-only indexes installed atomically with journal changes. */
export function createWorkbookCommentStore(initial: readonly WorkbookCommentThread[], directory: readonly Pick<WorkbookWorksheetIdentity, "id">[]) {
  let threads = Object.freeze(initial.map(copyWorkbookCommentThread));
  let locations = indexThreads(threads, directory);
  return {
    /** @returns Stable immutable collection at the current revision. */
    list: () => threads,
    /** @param cell - Requested worksheet cell. @returns Discussion whose marker is anchored to it. */
    at(cell: WorkbookAddress): WorkbookCommentThread | null {
      return locations.at.get(cell.sheetId)?.get(workbookCommentCellKey(cell)) ?? null;
    },
    /** @param range - Query rectangle. @returns Each discussion intersecting it once. */
    inRange(range: WorkbookRange): readonly WorkbookCommentThread[] {
      const matches: WorkbookCommentThread[] = [];
      locations.ranges.get(range.sheetId)?.(range, ({ thread }) => { matches.push(thread); return false; });
      return matches;
    },
    /** @param changes - Detached canonical journal changes. @param sheets - Worksheet directory after the patch.
     * @returns Installation callback once baseline and ownership checks succeed. */
    stage(changes: readonly WorkbookCommentChange[], sheets: readonly Pick<WorkbookWorksheetIdentity, "id">[]): () => void {
      const next = new Map(threads.map(thread => [thread.id, thread]));
      for (const { id, before, after } of changes) {
        if (!sameWorkbookCommentThread(before, next.get(id) ?? null) || after && after.id !== id) {
          throw new WorkbookError("operation-conflict", "评论已被修改，请刷新后重试。");
        }
        if (after) next.set(id, copyWorkbookCommentThread(after));
        else next.delete(id);
      }
      const list = Object.freeze([...next.values()]);
      const index = indexThreads(list, sheets);
      return () => { threads = list; locations = index; };
    }
  };
}
