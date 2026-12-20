import { storedMessages } from "../attachments/library";
import type { AiChatContextUsage } from "../conversations/types";
import type { AiChatWorkspaceOptions } from "../types";
import { createChatId, publish, updateChatMessage } from "./state";
import type { ChatState } from "./types";

/**
 * Adds the draft to the running request. The person's words show as a step of the answer being written, where the
 * model reads them, and the draft empties.
 * @param state - Controller internals.
 * @param options - Workspace options with the responder.
 * @param guidance - Optional plan adjustment, independent of the draft.
 * @returns Whether the running request took the draft.
 */
export async function steerRunningTurn(state: ChatState, options: AiChatWorkspaceOptions, guidance?: string): Promise<boolean> {
  const active = state.active;
  const text = (guidance ?? state.snapshot.draft).trim();
  if (!active || !text || state.destroyed || options.responder.steer === undefined) return false;
  const taken = await options.responder.steer(text).catch(() => false);
  if (!taken || state.active !== active) return false;
  const message = state.snapshot.messages.find(item => item.id === active.messageId);
  updateChatMessage(state, active.messageId, { parts: [...message?.parts ?? [], { id: createChatId("steer"), kind: "steer", content: text }] });
  if (guidance === undefined && state.snapshot.draft.trim() === text) publish(state, { draft: "" });
  state.milestone?.();
  return true;
}

/**
 * Marks a successful compaction without carrying the old window size into the next turn.
 * @param state - Controller internals.
 * @param context - Post-compaction estimate when available.
 */
export function markCompacted(state: ChatState, context?: AiChatContextUsage): void {
  const answer = [...state.snapshot.messages].reverse().find(message => message.role === "assistant");
  if (answer !== undefined) updateChatMessage(state, answer.id, { parts: [...answer.parts ?? [], { id: createChatId("compaction"), kind: "compaction" }] });
  publish(state, { context });
  state.onTurnSettled?.();
}

/**
 * Copies the displayed conversation up to an answer as a new conversation id, with the model's session copied to the
 * same point. The caller stores and opens it.
 * @param state - Controller internals.
 * @param options - Workspace options with the responder.
 * @param messageId - Answer the branch continues from.
 * @returns The branch's messages and session, or undefined when the answer cannot be branched from.
 */
export async function branchFromAnswer(state: ChatState, options: AiChatWorkspaceOptions, messageId: string) {
  const messages = state.snapshot.messages;
  const index = messages.findIndex(message => message.id === messageId);
  const answer = messages[index];
  if (answer?.role !== "assistant" || answer.pending) return undefined;
  const { sessionId } = state.snapshot;
  let copied: string | undefined;
  if (sessionId !== undefined && answer.sessionEntryId !== undefined && options.responder.fork !== undefined) {
    copied = await options.responder.fork(sessionId, answer.sessionEntryId).catch(() => undefined);
  }
  const kept = messages.slice(0, index + 1);
  const ids = new Set(kept.map(message => message.id));
  const reviews = state.snapshot.reviews.filter(review => ids.has(review.messageId));
  const previews = new Set(reviews.map(review => review.preview.id));
  return {
    sessionId: copied,
    messages: storedMessages(kept),
    reviews,
    documentEvents: state.snapshot.documentEvents.filter(event => {
      if (event.type === "preview-settled") return previews.has(event.previewId);
      const operation = event.type === "operation" ? event.operation.id : event.type === "preview" ? event.preview.operationId
        : "operationId" in event ? event.operationId : undefined;
      return operation !== undefined && ids.has(state.snapshot.operationMessageIds[operation] ?? "");
    }),
    operationMessageIds: Object.fromEntries(Object.entries(state.snapshot.operationMessageIds).filter(([, id]) => ids.has(id)))
  };
}
