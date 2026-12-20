import { formatWorkbookRange, workbookCommentRange, workbookRangesOverlap,
  type WorkbookCommentChange, type WorkbookCommentThread, type WorkbookRange } from "@quirekit/workbook";
import { boundWorkbookPage } from "../view";

/** @param thread - Canonical discussion. @returns Its complete A1 scope for follow-up commands. */
function commentTarget(thread: WorkbookCommentThread) {
  const range = workbookCommentRange(thread);
  return { sheetId: range.sheetId, range: formatWorkbookRange(range) };
}

/** @param threads - Authorized workbook discussion directory. @param target - Single worksheet region to read.
 * @param offset - Message continuation index. @param limit - Number of messages requested.
 * @param threadId - Optional thread to read without unrelated messages.
 * @returns Bounded attributed messages, with IDs and exact ranges for follow-up commands. */
export function queryWorkbookComments(threads: readonly WorkbookCommentThread[], target: WorkbookRange, offset: number, limit: number, threadId?: string) {
  let total = 0;
  const entries = [];
  for (const thread of threads) {
    const { messages } = thread;
    if (threadId !== undefined && thread.id !== threadId || !workbookRangesOverlap(workbookCommentRange(thread), target)) continue;
    const source = commentTarget(thread);
    const start = Math.max(0, offset - total);
    for (let index = start; index < messages.length && entries.length < limit; index++) {
      const { id, author, text, createdAt } = messages[index]!;
      entries.push({ threadId: thread.id, messageId: id, ...source, kind: thread.kind, root: index === 0,
        resolved: thread.resolved, author: author.name, text: text.slice(0, 1500), ...(text.length > 1500 && { truncated: true }),
        ...(createdAt !== undefined && { createdAt }) });
    }
    total += messages.length;
  }
  const following = offset + entries.length;
  const page = boundWorkbookPage(entries, offset, following < total ? following : null);
  return { comments: page.entries, totalMessages: total, nextOffset: page.nextOffset };
}

/** @param changes - Authored or structural comment mutations. @returns Public locations and change counts, excluding message bodies. */
export function workbookCommentChangeReferences(changes: readonly WorkbookCommentChange[] = []) {
  return { count: changes.length, entries: changes.slice(0, 20).map(({ id, before, after }) => ({
    threadId: id, ...(before && { before: commentTarget(before) }),
    ...(after && { after: { ...commentTarget(after), resolved: after.resolved } })
  })) };
}

/** @param changes - Exact confirmed candidate effects. @param names - Readable sheet names.
 * @param authored - The new or edited text submitted to the comment commands.
 * @returns Review copy with the full outgoing text and bounded structural details. */
export function describeWorkbookCommentChanges(changes: readonly WorkbookCommentChange[], names: ReadonlyMap<string, string>, authored: ReadonlySet<string>) {
  const lines = [];
  for (const { before, after } of changes) {
    const discussion = after ?? before;
    if (!discussion) continue;
    const { sheetId, range } = commentTarget(discussion);
    const target = `${names.get(sheetId) ?? sheetId}!${range}`;
    if (lines.length < 20) {
      if (!before) lines.push(`Start a comment in ${target}.`);
      else if (!after) lines.push(`Delete the discussion in ${target}.`);
      else {
        const origin = commentTarget(before);
        const moved = origin.sheetId !== sheetId || origin.range !== range;
        if (moved) lines.push(`Move the discussion from ${names.get(origin.sheetId) ?? origin.sheetId}!${origin.range} to ${target}.`);
        if (before.resolved !== after.resolved) lines.push(`${after.resolved ? "Resolve" : "Reopen"} the discussion in ${target}.`);
        else if (!moved) lines.push(`Update comments in ${target}.`);
      }
    }
    if (!after || !authored.size) continue;
    const previous = new Map(before?.messages.map(message => [message.id, message.text]));
    for (const message of after.messages) {
      if (authored.has(message.text) && previous.get(message.id) !== message.text) lines.push(`${target} · ${message.author.name}\n${message.text}`);
    }
  }
  if (changes.length > 20) lines.push(`${changes.length} comment changes in total.`);
  return lines;
}
