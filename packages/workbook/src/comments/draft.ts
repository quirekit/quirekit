import { v4 as uuidv4 } from "uuid";
import { copyWorkbookCommentAuthor, copyWorkbookCommentThread, sameWorkbookCommentThread } from "./model";
import type { WorkbookCommentAction, WorkbookCommentActor, WorkbookCommentChange, WorkbookCommentMessage, WorkbookCommentThread,
  WorkbookCommentWriteBasis } from "./types";
import { WorkbookError } from "../model/error";
import { workbookRangeContains, workbookRangesOverlap, workbookRangeSize } from "../model/range";
import type { WorkbookAddress, WorkbookRange } from "../model/types";
import type { WorkbookPositionEdit } from "../structure/types";
import { workbookCellShiftOverflows } from "../structure/cell-shift";
import { WorkbookAxisMoveConfirmationRequired } from "../structure/move";
import { isWorkbookAxisMove, isWorkbookCellShift } from "../structure/positions";
import type { WorkbookDraftSource } from "../session/types";
import { freeWorkbookCommentCell, relocateWorkbookComments, requireWorkbookCommentCell } from "./placement";
import { sameWorkbookCommentRange, workbookCommentRange } from "./range";
import { workbookCommentCellKey } from "./store";
import { transferWorkbookComments } from "./transfer";

/** @param actor - Trusted principal. @param text - Authored text. @returns A new first-publication message. */
function message(actor: WorkbookCommentActor, text: string): WorkbookCommentMessage {
  return { id: uuidv4(), author: copyWorkbookCommentAuthor(actor), text, createdAt: Date.now() };
}

/** @param thread - Exact existing discussion. @param action - Change to apply. @param actor - Trusted principal.
 * @returns Result and whether it required access as a moderator. */
function updateThread(thread: WorkbookCommentThread, action: Exclude<WorkbookCommentAction, { kind: "add" }>,
  actor: WorkbookCommentActor): { next: WorkbookCommentThread | null; moderate: boolean } {
  if (action.kind === "resolve") return { next: { ...thread, kind: "thread", resolved: action.resolved }, moderate: false };
  if (action.kind === "reply") {
    if (thread.resolved) throw new WorkbookError("command-unavailable", "请先重新打开评论，再回复。");
    return { next: { ...thread, kind: "thread", messages: [...thread.messages, message(actor, action.text)] }, moderate: false };
  }
  const entry = thread.messages.find(item => item.id === action.messageId);
  if (!entry) throw new WorkbookError("invalid-input", "当前评论中找不到这条消息。");
  const otherAuthor = entry.author.id !== actor.id;
  if (action.kind === "edit" && otherAuthor || action.kind === "remove" && otherAuthor && !actor.moderate) {
    throw new WorkbookError("permission-denied", "只有消息本人可以编辑，作者或管理者可以删除。");
  }
  if (action.kind === "edit") {
    const messages = thread.messages.map(item => item.id === entry.id ? { ...item, text: action.text } : item);
    return { next: { ...thread, messages: [messages[0]!, ...messages.slice(1)] }, moderate: false };
  }
  return { next: thread.id === entry.id ? null : { ...thread,
    messages: [thread.messages[0], ...thread.messages.slice(1).filter(item => item.id !== entry.id)] }, moderate: otherAuthor };
}

/** @param source - Canonical sparse discussions and authenticated write authority.
 * @param scopes - Additional moved or copied anchors covered by the transaction.
 * @returns Comment mutations in the workbook's detached command draft. */
export function createWorkbookCommentDraft(source: WorkbookDraftSource, scopes: WorkbookRange[]) {
  let current: Map<string, WorkbookCommentThread> | undefined;
  let requiredActor: WorkbookCommentWriteBasis | undefined;
  const changes = new Map<string, WorkbookCommentChange>();

  /** @returns A detached catalog, loaded only for an actual comment or coordinate edit. */
  function catalog(): Map<string, WorkbookCommentThread> {
    return current ??= new Map(source.commentThreads().map(thread => [thread.id, thread]));
  }

  /** @param id - Root message identity. @param value - Next comment or deletion. */
  function write(id: string, value: WorkbookCommentThread | null): void {
    const threads = catalog();
    const previous = threads.get(id) ?? null;
    const next = value && copyWorkbookCommentThread(value);
    if (sameWorkbookCommentThread(previous, next)) return;
    const original = changes.get(id);
    const before = original ? original.before : previous;
    if (next) threads.set(id, next);
    else threads.delete(id);
    if (sameWorkbookCommentThread(before, next)) changes.delete(id);
    else changes.set(id, Object.freeze({ id, before, after: next }));
  }

  /** @param original - Complete discussion being cloned. @param cell - New anchor. @param range - New region, when present. */
  function copyThread(original: WorkbookCommentThread, cell: WorkbookAddress, range?: WorkbookRange): void {
    const entries = original.messages.map(entry => ({ ...entry, id: uuidv4() }));
    const root = entries[0]!;
    const copy = { ...original, id: root.id, cell, range, messages: [root, ...entries.slice(1)] as const };
    scopes.push(workbookCommentRange(copy));
    write(root.id, copy);
  }

  /** @param target - Requested new scope. @param actor - Authenticated author. @param text - Comment body. */
  function add(target: WorkbookRange, actor: WorkbookCommentActor, text: string): void {
    const sheet = [...catalog().values()].filter(thread => thread.cell.sheetId === target.sheetId);
    if (sheet.some(thread => sameWorkbookCommentRange(workbookCommentRange(thread), target))) {
      throw new WorkbookError("operation-conflict", "此选区已有评论，可以继续回复。");
    }
    const occupied = new Set(sheet.map(thread => workbookCommentCellKey(thread.cell)));
    let cell = freeWorkbookCommentCell(target, occupied);
    // A single-cell discussion can take its exact slot if the region currently using it has another slot.
    if (!cell && workbookRangeSize(target) === 1) {
      const existing = sheet.find(thread => thread.range && thread.cell.row === target.startRow && thread.cell.column === target.startColumn);
      if (existing?.range) {
        const substitute = requireWorkbookCommentCell(existing.range, occupied);
        source.authorize([existing.range]);
        scopes.push(existing.range);
        write(existing.id, { ...existing, cell: substitute });
        cell = existing.cell;
      }
    }
    cell ??= requireWorkbookCommentCell(target, occupied);
    const root = message(actor, text);
    write(root.id, { id: root.id, cell, range: target, kind: "thread", resolved: false, messages: [root] });
  }

  return {
    /** @param range - Entire copied band. @returns Discussions fully contained in the selected cells. */
    contained(range: WorkbookRange): readonly WorkbookCommentThread[] {
      if (!current && !source.commentThreads().length) return [];
      return [...catalog().values()].filter(thread => workbookRangeContains(range, workbookCommentRange(thread)));
    },
    copyThread,
    /** @param from - Authorized source rectangle. @param to - Authorized destination rectangle. */
    transfer(from: WorkbookRange, to: WorkbookRange): void {
      if (!current && !source.commentThreads().length) return;
      for (const thread of transferWorkbookComments(catalog().values(), from, to)) {
        // A destination region displaced by a single-cell comment may extend outside the paste area.
        const range = workbookCommentRange(thread);
        if (!workbookRangeContains(to, range)) {
          source.authorize([range]);
          scopes.push(range);
        }
        write(thread.id, thread);
      }
    },
    /** @param target - Requested new range or existing discussion target. @param action - Requested discussion mutation. */
    edit(target: WorkbookRange, action: WorkbookCommentAction): void {
      const actor = source.commentActor();
      if (!actor || requiredActor && actor.id !== requiredActor.actorId) throw new WorkbookError("permission-denied", "评论需要当前编辑者身份。");
      let moderate = false;
      if (action.kind === "add") {
        add(target, actor, action.text);
      } else {
        const existing = catalog().get(action.threadId);
        if (!existing) throw new WorkbookError("operation-conflict", "评论位置已变化，请重新定位。");
        const range = workbookCommentRange(existing);
        if (!sameWorkbookCommentRange(range, target)) {
          if (workbookRangeSize(target) !== 1 || !workbookRangesOverlap(range, target)) {
            throw new WorkbookError("operation-conflict", "评论位置已变化，请重新定位。");
          }
          source.authorize([range]);
          scopes.push(range);
        }
        const next = updateThread(existing, action, actor);
        moderate = next.moderate;
        write(existing.id, next.next);
      }
      requiredActor = { actorId: actor.id, moderate: moderate || requiredActor?.moderate === true };
    },
    /** @param position - Accepted structural change, applied in command order. @param replace - Permission to replace discussions in a move destination. */
    relocate(position: WorkbookPositionEdit, replace = false): void {
      if (!current && !source.commentThreads().length) return;
      const threads = [...catalog().values()].filter(thread => thread.cell.sheetId === position.sheetId);
      if (isWorkbookCellShift(position) && threads.some(thread => workbookCellShiftOverflows(workbookCommentRange(thread), position))) {
        throw new WorkbookError("resource-limit", "This insertion would push a comment outside the worksheet.");
      }
      const placements = relocateWorkbookComments(threads, position);
      for (const thread of threads) {
        const next = placements.get(thread.id) ?? null;
        if (isWorkbookAxisMove(position) && !next && !replace) throw new WorkbookAxisMoveConfirmationRequired("移动会替换目标范围内的评论。请确认后再移动。");
        if (sameWorkbookCommentThread(thread, next)) continue;
        scopes.push(workbookCommentRange(thread));
        if (next) scopes.push(workbookCommentRange(next));
        write(thread.id, next);
      }
    },
    /** @param sheetId - Copied worksheet. @param target - New worksheet ID. */
    duplicate(sheetId: string, target: string): void {
      if (!current && !source.commentThreads().length) return;
      const retained = [...catalog().values()].filter(thread => thread.cell.sheetId === sheetId);
      for (const thread of retained) {
        const cell = { ...thread.cell, sheetId: target };
        scopes.push(workbookCommentRange(thread));
        copyThread(thread, cell, thread.range && { ...thread.range, sheetId: target });
      }
    },
    /** @param sheetId - Removed worksheet. */
    remove(sheetId: string): void {
      if (!current && !source.commentThreads().length) return;
      for (const thread of catalog().values()) if (thread.cell.sheetId === sheetId) write(thread.id, null);
    },
    /** @returns Exact confirmed changes, detached from the command-local catalog. */
    changes: (): readonly WorkbookCommentChange[] => Object.freeze([...changes.values()]),
    /** @returns Identity and privileges to revalidate immediately before publishing. */
    basis: (): WorkbookCommentWriteBasis | undefined => requiredActor
  };
}
