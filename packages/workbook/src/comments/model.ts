import { validate as validateUuid } from "uuid";
import { WorkbookError } from "../model/error";
import { validateWorkbookAddress, validateWorkbookRange, workbookRangesOverlap, workbookRangeSize } from "../model/range";
import { sameWorkbookCommentRange, workbookCommentCellRange, workbookCommentRange } from "./range";
import type { WorkbookCommentActor, WorkbookCommentAuthor, WorkbookCommentMessage, WorkbookCommentThread, WorkbookCommentWriteBasis } from "./types";

/** Native spreadsheet text limit, in UTF-16 units. */
export const maximumWorkbookCommentLength = 32767;

/** @param value - Authorized author or stored person. @returns Detached valid attribution. */
export function copyWorkbookCommentAuthor(value: WorkbookCommentAuthor): WorkbookCommentAuthor {
  const { id } = value;
  const name = value.name.trim();
  if (!id || id.length > 180 || /[\u0000-\u001F]/u.test(id) || !name || name.length > 120 || /[\u0000-\u001F]/u.test(name)) {
    throw new WorkbookError("invalid-input", "评论作者信息无效。");
  }
  return Object.freeze({ id, name });
}

/** @param message - Worksheet plain-text entry. @returns Checked, immutable message. */
function copyMessage({ id, author, text, createdAt }: WorkbookCommentMessage): WorkbookCommentMessage {
  const content = text.replace(/\r\n?/gu, "\n");
  if (!validateUuid(id) || !content.trim() || content.length > maximumWorkbookCommentLength
    || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/u.test(content)
    || createdAt !== undefined && (!Number.isInteger(createdAt) || createdAt < 0 || createdAt > 253402300799999)) {
    throw new WorkbookError("invalid-input", "请输入有效的评论文字。");
  }
  return Object.freeze({ id: id.toLowerCase(), author: copyWorkbookCommentAuthor(author), text: content,
    ...(createdAt !== undefined && { createdAt }) });
}

/** @param value - Proposed native comment and its messages. @returns Checked immutable discussion. */
export function copyWorkbookCommentThread(value: WorkbookCommentThread): WorkbookCommentThread {
  const { cell, kind, resolved, range } = value;
  validateWorkbookAddress(cell);
  if (range) {
    validateWorkbookRange(range);
    if (!workbookRangesOverlap(workbookCommentCellRange(cell), range) || kind === "note" && workbookRangeSize(range) > 1) {
      throw new WorkbookError("invalid-input", "原生评论位置必须位于评论范围内。");
    }
  }
  const [root, ...replies] = value.messages;
  if (!root || value.id !== root.id || typeof resolved !== "boolean" || kind !== "note" && kind !== "thread"
    || kind === "note" && (resolved || replies.length)) throw new WorkbookError("invalid-input", "评论线程或批注信息无效。");
  const messages = Object.freeze([copyMessage(root), ...replies.map(copyMessage)] as const);
  return Object.freeze({ id: messages[0].id, cell: Object.freeze({ ...cell }), kind, resolved, messages,
    ...(range && workbookRangeSize(range) > 1 && { range: Object.freeze({ ...range }) }) });
}

/** @param before - Confirmed state. @param after - Expected state. @returns Whether it is the same discussion before a change. */
export function sameWorkbookCommentThread(before: WorkbookCommentThread | null, after: WorkbookCommentThread | null): boolean {
  if (before === after) return true;
  if (!before || !after || before.id !== after.id || before.kind !== after.kind || before.resolved !== after.resolved
    || before.cell.sheetId !== after.cell.sheetId || before.cell.row !== after.cell.row || before.cell.column !== after.cell.column
    || before.messages.length !== after.messages.length || !sameWorkbookCommentRange(workbookCommentRange(before), workbookCommentRange(after))) return false;
  return before.messages.every((message, index) => {
    const next = after.messages[index]!;
    return message.id === next.id && message.text === next.text && message.createdAt === next.createdAt
      && message.author.id === next.author.id && message.author.name === next.author.name;
  });
}

/** @param actor - Currently authenticated principal. @param basis - Capability checked while preparing the mutation. */
export function assertWorkbookCommentActor(actor: WorkbookCommentActor | null, basis: WorkbookCommentWriteBasis): void {
  if (!actor || actor.id !== basis.actorId || basis.moderate && !actor.moderate) {
    throw new WorkbookError("permission-denied", "评论权限已变化，请重新提交。");
  }
}
