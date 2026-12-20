import type { AiChatDocumentResult } from "../document/types";
import type { AiChatWorkspaceOptions } from "../types";
import type { ChatState } from "../session/types";
import { branchFromAnswer } from "../session/extras";
import { createChatId, publish } from "../session/state";
import type { AiChatConversationRecord } from "./types";
import type { ChatConversations } from "./binding";

/** @param state - Current conversation. @param options - Native history and storage.
 * @returns Whether the preceding answer or the start of the conversation is reachable.
 */
export function canResumeBeforeTurn(state: ChatState, options: AiChatWorkspaceOptions): boolean {
  const { messages, sessionId } = state.snapshot;
  const previous = messages.at(-3);
  return !!(options.conversations && options.documentKey && options.responder.open && sessionId &&
    (!previous || (previous.role === "assistant" && previous.sessionEntryId && options.responder.fork)));
}

/** Retain consecutive native edits, dropping history across an unrelated change.
 * @param state - Active workspace.
 * @param options - History ports.
 * @param messageId - Owning answer.
 * @param result - Native document outcome.
 */
export function retainCheckpoint(state: ChatState, options: AiChatWorkspaceOptions, messageId: string, result: AiChatDocumentResult): void {
  const outcome = { ...result, messageId, canResume: canResumeBeforeTurn(state, options) };
  const stored = state.snapshot.checkpoints ?? [];
  const tip = stored.at(-1)?.history;
  const chain = result.history && tip && tip.after === result.history.before ? stored.slice(-19) : [];
  publish(state, { outcome, checkpoints: [...chain, outcome] });
}

/** Prepare an independent branch first. On a stale document restore the original native session too.
 * @param state - Current chat binding. @param options - Storage and native responder.
 * @param conversations - Bound conversation commands. @param messageId - Answer owning the result.
 * @param resume - Also rewind the model. @returns Whether the user-selected restore completed.
 */
export async function restoreChatCheckpoint(state: ChatState, options: AiChatWorkspaceOptions, conversations: ChatConversations | undefined,
  messageId: string, resume: boolean): Promise<boolean> {
  const snapshot = state.snapshot;
  const { messages, sessionId } = snapshot;
  const tip = snapshot.outcome;
  const checkpoints = snapshot.checkpoints ?? (tip ? [tip] : []);
  const index = checkpoints.findIndex(item => item.messageId === messageId);
  const outcome = checkpoints[index];
  if (state.destroyed || state.resetting || snapshot.pending || state.queue.size || !outcome?.restore) return false;
  const affected = checkpoints.slice(index);
  if (snapshot.reviews.some(review => affected.some(item => item.messageId === review.messageId) && review.state !== "approved")) return false;
  const { responder, conversations: library, documentKey } = options;
  const anchor = messages.findIndex(item => item.id === messageId);
  if (anchor < 1 || (resume && (!outcome.canResume || !conversations || snapshot.draftAttachments?.length))) return false;
  state.resetting = true;
  publish(state, { pending: true });
  let record: AiChatConversationRecord | null = null;
  let switched = false, applied = false;
  try {
    if (resume) {
      if (!library || !documentKey || !responder.open || !sessionId) return false;
      await conversations!.save();
      const previous = messages[anchor - 2];
      if (previous) {
        const branch = await branchFromAnswer(state, options, previous.id);
        if (!branch?.sessionId || branch.sessionId === sessionId) return false;
        const id = createChatId("conversation"), now = Date.now();
        const { sessionId: native, ...history } = branch;
        record = { id, documentKey, title: state.snapshot.conversationTitle ?? "", pinned: false, createdAt: now, updatedAt: now,
          branchOf: snapshot.conversationId, modelId: snapshot.selectedModelId, thinkingLevel: snapshot.thinkingLevel,
          sessionId: native, conversation: { ...history, conversationId: id } };
        await library.put(record);
      }
      switched = true;
      await responder.open(record?.sessionId);
    }
    // The host performs its own final revision comparison inside its write boundary.
    if (state.destroyed || state.snapshot.conversationId !== snapshot.conversationId || state.snapshot.outcome !== tip) return false;
    if (outcome === tip) applied = await outcome.restore();
    else {
      const chain = affected.flatMap(item => item.history ? [item.history] : []);
      if (chain.length !== affected.length || !outcome.history || !tip?.history) return false;
      const current = () => !state.destroyed && state.snapshot.outcome === tip && tip.history!.current();
      if (current()) applied = await outcome.history.rewind(current, chain);
    }
    if (!applied) return false;
    publish(state, { outcome: undefined, checkpoints: [] });
    if (resume) conversations!.display(record);
    return true;
  } catch {
    return false;
  } finally {
    if (!applied) {
      if (switched && !state.destroyed) {
        try { await responder.open?.(sessionId); } catch { publish(state, { errorCode: "session-failed" }); }
      }
      if (record) {
        try { await library!.remove(record.id); await responder.remove?.(record.sessionId!); } catch { /* Preserve the original. */ }
      }
    }
    state.resetting = false;
    publish(state, { pending: false });
  }
}
