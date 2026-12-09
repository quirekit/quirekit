import { appendAiChatTextMessagePart, finalizeAiChatMessageParts, upsertAiChatTraceMessagePart } from "../message-parts/model";
import type { AiChatSnapshot, AiChatSubmitInput, AiChatWorkspaceOptions } from "../types";
import { captureDraftTarget, queueRows, readDraftTurn } from "./queue";
import { publish, updateChatMessage } from "./state";
import type { ChatState, QueuedChatTurn } from "./types";

/** Execute a fresh draft or transfer a captured follow-up to the responder.
 * @param state - Retained conversation state.
 * @param options - Public document and persistent harness ports.
 * @param queued - Accepted follow-up with its original document target.
 * @param preferences - Idle selections to restore after the queue drains or pauses.
 * @param draftInput - What the model reads instead of a fresh draft, such as expanded slash commands, and its files.
 * @returns Turn settlement, with failures retained as presentation state.
 */
export function submitChatTurn(state: ChatState, options: AiChatWorkspaceOptions, queued?: QueuedChatTurn,
  preferences: Pick<AiChatSnapshot, "selectedModelId" | "thinkingLevel" | "authorizationMode"> = {
    selectedModelId: state.snapshot.selectedModelId, thinkingLevel: state.snapshot.thinkingLevel, authorizationMode: state.snapshot.authorizationMode
  }, draftInput?: AiChatSubmitInput): Promise<void> {
  const input = queued ?? readDraftTurn(state, draftInput);
  const { id, prompt, modelPrompt, attachments, authorizationMode, model, thinkingLevel, selectionQuote } = input;
  const messageId = `${id}-assistant`;
  const controller = new AbortController();
  // A synchronous subscriber can reset on the very first publication. Give that reset a settlement to await.
  let settleWith!: (execution: Promise<void>) => void;
  const settled = new Promise<void>(resolve => { settleWith = resolve; });
  const active = { controller, messageId, settled, previewExpired: false };
  state.active = active;
  let requestId = queued?.requestId;
  let captureError: unknown;
  if (queued) state.queue.delete(queued.id);
  else {
    try { requestId = captureDraftTarget(input, options); } catch (error) { captureError = error; }
  }
  publish(state, {
    ...(queued ? { queued: queueRows(state) } : { draft: "" }), pending: true, errorCode: undefined,
    selectedModelId: model.id, thinkingLevel, authorizationMode,
    messages: [...state.snapshot.messages,
      { id: `${id}-user`, role: "user", content: prompt, selectionQuote, ...(attachments ? { attachments } : {}), createdAt: new Date().toISOString(), status: "complete" },
      { id: messageId, role: "assistant", content: "", parts: [], createdAt: new Date().toISOString(), pending: true, status: "pending" }]
  });
  let sequence = 0;
  /** @returns Current assistant message. */
  const current = () => state.snapshot.messages.find(message => message.id === messageId)!;
  /** @returns Whether this observer still belongs to the live turn. */
  const live = () => !state.destroyed && state.active === active && !controller.signal.aborted;
  /** @param kind - Part family. @returns Stable part identity. */
  const nextPart = (kind: string) => `${messageId}:${kind}:${++sequence}`;
  /** @param error - Optional terminal adapter failure. */
  function fail(error?: unknown): void {
    const code = controller.signal.aborted ? "cancelled" : active.previewExpired ? "stale-preview" : readErrorCode(error);
    publish(state, { errorCode: code });
    const message = state.snapshot.messages.find(item => item.id === messageId);
    updateChatMessage(state, messageId, {
      pending: false, errorCode: code, status: code === "cancelled" ? "stopped" : "error",
      parts: finalizeAiChatMessageParts(message?.parts ?? [], "", kind => `${messageId}:final:${kind}`)
    });
  }
  settleWith(execute());
  return settled;

  /** Keep document events attached to this message through its final review, then transfer ownership. */
  async function execute(): Promise<void> {
    let completed = false;
    try {
      controller.signal.throwIfAborted();
      if (requestId === undefined) throw captureError;
      const result = await options.responder.respond({
        id, prompt: modelPrompt ?? prompt, ...(attachments ? { attachments } : {}), model, ...(thinkingLevel === undefined ? {} : { thinkingLevel }), authorizationMode, document: options.document, requestId, signal: controller.signal,
        onContentDelta(content, detail) {
          if (!live() || active.previewExpired || !content) return;
          const message = current();
          updateChatMessage(state, messageId, { content: message.content + content, status: "streaming",
            ...(detail !== undefined ? { detail } : {}),
            parts: appendAiChatTextMessagePart(message.parts ?? [], "content", nextPart("content"), content) });
        },
        onReasoningDelta(content) {
          if (!live() || active.previewExpired || !content) return;
          updateChatMessage(state, messageId, { status: "streaming",
            parts: appendAiChatTextMessagePart(current().parts ?? [], "reasoning", nextPart("reasoning"), content) });
        },
        onTrace(entry) {
          if (state.destroyed || state.active !== active) return;
          updateChatMessage(state, messageId, { parts: upsertAiChatTraceMessagePart(current().parts ?? [], entry) });
        }
      });
      controller.signal.throwIfAborted();
      if (!active.previewExpired && options.document.finishRequest) {
        await options.document.finishRequest(requestId, controller.signal);
        controller.signal.throwIfAborted();
      }
      // An expired approval has a local outcome even if the responder claims the write succeeded.
      if (active.previewExpired) {
        fail();
        return;
      }
      publish(state, { sessionId: result.sessionId ?? state.snapshot.sessionId, context: result.context ?? state.snapshot.context });
      const contentInDetail = result.contentInDetail && result.detail !== undefined;
      const parts = current().parts ?? [];
      // A structured final answer supersedes the temporary reading output.
      // Retain the final text for copying and detail-free presentation.
      const retained = contentInDetail ? parts.filter(part => part.kind !== "content") : parts;
      updateChatMessage(state, messageId, { content: result.content, pending: false, status: "complete",
        parts: finalizeAiChatMessageParts(retained, result.content, nextPart),
        ...(contentInDetail && { contentInDetail: true }),
        ...(result.detail !== undefined ? { detail: result.detail } : {}), ...(result.entryId ? { sessionEntryId: result.entryId } : {}) });
      completed = true;
    } catch (error) { fail(error); }
    finally {
      // Existing tracked changes remain reviewable on stopped turns. The optional
      // staged edit only finalizes after successful model execution.
      if (requestId !== undefined) {
        if (!state.destroyed) {
          try { options.document.reviewRequest(requestId); } catch { /* Review is optional; the turn still settles. */ }
        }
        try { options.document.releaseRequest(requestId); }
        catch (error) { completed = false; fail(error); }
      }
      state.active = undefined;
      const next = state.queue.values().next().value;
      if (next && completed && !controller.signal.aborted && !state.resetting && !state.destroyed) {
        void submitChatTurn(state, options, next, preferences);
      } else {
        publish(state, { ...preferences, pending: state.resetting });
      }
      if (!state.destroyed) state.onTurnSettled?.();
    }
  }
}

/** Read only a stable machine category; arbitrary provider bodies never become user copy.
 * @param error - Unknown execution failure.
 * @returns Safe failure classification.
 */
function readErrorCode(error: unknown): string {
  if (error !== null && typeof error === "object" && "code" in error && typeof error.code === "string"
    && ["cancelled", "timeout", "turn-budget-exceeded", "no-progress", "provider-failed", "rate-limited", "context-exceeded",
      "session-failed", "busy", "closed", "document-mismatch", "invalid-response", "stale-revision", "permission-denied", "draft-discarded"].includes(error.code)) return error.code;
  return "session-failed";
}
