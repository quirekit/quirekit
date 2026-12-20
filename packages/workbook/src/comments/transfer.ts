import { WorkbookError } from "../model/error";
import { formatWorkbookRange, workbookRangeContains } from "../model/range";
import type { WorkbookRange } from "../model/types";
import { mapWorkbookTransferredAddress, mapWorkbookTransferredRange } from "../structure/transfer";
import { freeWorkbookCommentCell } from "./placement";
import { workbookCommentRange } from "./range";
import { workbookCommentCellKey } from "./store";
import type { WorkbookCommentThread } from "./types";

/** @param thread - Fully selected discussion. @param from - Original cells. @param to - Equally sized destination.
 * @returns The same discussion with its marker and full extent translated together. */
function translate(thread: WorkbookCommentThread, from: WorkbookRange, to: WorkbookRange): WorkbookCommentThread {
  const { cell, range } = thread;
  return { ...thread, cell: mapWorkbookTransferredAddress(cell, from, to),
    range: range && mapWorkbookTransferredRange(range, from, to) };
}

/** @returns A non-destructive refusal when native comments cannot coexist at the requested location. */
function conflict(): never {
  throw new WorkbookError("operation-conflict", "目标位置已有评论，请换个位置粘贴。");
}

/** @param threads - Discussions at the current step of the command draft. @param from - Validated cut area.
 * @param to - Validated paste area. @returns Changed discussions only, including any displaced region markers. */
export function transferWorkbookComments(threads: Iterable<WorkbookCommentThread>, from: WorkbookRange, to: WorkbookRange): WorkbookCommentThread[] {
  const incoming: WorkbookCommentThread[] = [];
  const stationary = new Map<number, WorkbookCommentThread>();
  const regions = new Set<string>();
  // Vacate the entire source before resolving collisions, including for overlapping moves on one sheet.
  for (const thread of threads) {
    const range = workbookCommentRange(thread);
    if (workbookRangeContains(from, range)) {
      incoming.push(translate(thread, from, to));
    } else if (thread.cell.sheetId === to.sheetId) {
      stationary.set(workbookCommentCellKey(thread.cell), thread);
      if (thread.range && workbookRangeContains(to, range)) regions.add(formatWorkbookRange(range));
    }
  }
  if (!incoming.length) return [];

  // Every single-cell note owns its exact native slot. Keep other markers in place whenever possible.
  const changes: WorkbookCommentThread[] = [];
  const displaced: WorkbookCommentThread[] = [];
  const occupied = new Set(stationary.keys());
  for (const thread of incoming) {
    if (thread.range && regions.has(formatWorkbookRange(thread.range))) conflict();
    const key = workbookCommentCellKey(thread.cell);
    const existing = stationary.get(key);
    if (existing && thread.range) {
      displaced.push(thread);
      continue;
    }
    if (existing) {
      if (!existing.range) conflict();
      displaced.push(existing);
    }
    changes.push(thread);
    occupied.add(key);
  }
  // Only a region marker can move independently of its footprint. Never discard an existing conversation.
  for (const thread of displaced) {
    const cell = freeWorkbookCommentCell(workbookCommentRange(thread), occupied);
    if (!cell) conflict();
    occupied.add(workbookCommentCellKey(cell));
    changes.push({ ...thread, cell });
  }
  return changes;
}
