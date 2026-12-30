import { createAiChatSemanticRank } from "../attachments/semantic";
import { taskPreferences } from "./preferences";
import { policy } from "../attachments/policy";
import { attachmentScope, prepareFiles, previousFiles, previewBudget } from "../attachments/session";
import { addressedPrompt, readReferences } from "../document/references";
import { retainCheckpoint } from "../conversations/checkpoint";
import { appendAiChatTextMessagePart, endAiChatReasoningMessagePart, finalizeAiChatMessageParts, upsertAiChatTraceMessagePart } from "../message-parts/model";
import type { AiChatSnapshot, AiChatSubmitInput, AiChatWorkspaceOptions } from "../types";
import { captureDraftTarget, queueRows, readDraftTurn } from "./queue";
import { turnActions } from "./interactions";
import { publish, readableCompaction, settleCompactions, showCompaction, updateChatMessage } from "./state";
import type { ChatState, QueuedChatTurn } from "./types";
import { usableContextTokens } from "./models";
import { offerReviews, type OfferedReviews } from "./reviews";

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
  const { id, prompt, attachments, authorizationMode, model, thinkingLevel, selectionQuote } = input;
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
      { id: `${id}-user`, role: "user", content: prompt, ...(input.references ? { references: input.references } : {}), selectionQuote, ...(attachments ? { attachments, attachmentScope: attachmentScope(model) } : {}), createdAt: new Date().toISOString(), status: "complete" },
      { id: messageId, role: "assistant", modelId: model.id, content: "", parts: [], createdAt: new Date().toISOString(), pending: true, status: "pending" }]
  });
  state.milestone?.();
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
    const explanation = code === "cancelled" || code === "stale-preview" ? undefined : readUserMessage(error);
    publish(state, { errorCode: code });
    const message = state.snapshot.messages.find(item => item.id === messageId);
    updateChatMessage(state, messageId, {
      pending: false, errorCode: code, ...(explanation ? { errorMessage: explanation } : {}), status: code === "cancelled" ? "stopped" : "error",
      parts: finalizeAiChatMessageParts(message ? settleCompactions(message).parts ?? [] : [], "", kind => `${messageId}:final:${kind}`)
    });
  }
  settleWith(execute());
  return settled;

  /** Keep document events attached to this message through its final review, then transfer ownership. */
  async function execute(): Promise<void> {
    let completed = false;
    let finish: ReturnType<NonNullable<AiChatWorkspaceOptions["watchEdits"]>> | undefined;
    try {
      controller.signal.throwIfAborted();
      if (requestId === undefined) throw captureError;
      try { finish = options.watchEdits?.(requestId); } catch { /* An unavailable snapshot must not block reading. */ }
      const setting = options.attachments;
      const config = policy(setting);
      if (attachments?.length && setting === false) throw new Error("Attachments disabled.");
      const files = attachments?.length ? await prepareFiles(attachments, config, model, controller.signal) : undefined;
      controller.signal.throwIfAborted();
      const previous = previousFiles(state.snapshot.messages, files ?? [], model, setting);
      // Read when the request is sent, not when it was queued: the person may decide in between.
      const updates = offerReviews(state, true);
      let summarized: OfferedReviews | undefined;
      /** Marks the updates as told once the model has answered anything, even if the turn is stopped later. */
      const received = () => { updates.accept(messageId); };
      const result = await options.responder.respond({
        ...(updates.facts.length ? { reviewUpdates: updates.facts } : {}),
        reviews: () => (summarized = offerReviews(state, false)).facts,
        ...taskPreferences(options, prompt, state.snapshot.messages),
        ...(previous.length ? { previousAttachments: previous } : {}),
        ...(config.rank ? { rankAttachments: config.rank } : config.embed ? { rankAttachments: createAiChatSemanticRank(config.embed) } : {}),
        attachmentPreviewChars: previewBudget(config, model),
        contextTokens: usableContextTokens(model, state.snapshot.contextLimit),
        onCompaction(compaction) {
          if (state.destroyed || state.active !== active) return;
          showCompaction(state, messageId, readableCompaction(options.document, compaction));
          if (compaction.status === "completed") summarized?.accept(messageId);
        },
        onSource(source) {
          if (!live()) return;
          const previous = current().evidence ?? [];
          const evidence = [...previous.filter(item => item.fileId !== source.fileId || item.part !== source.part ||
            item.from !== source.from || item.kind !== source.kind || item.range !== source.range), source].slice(-64);
          updateChatMessage(state, messageId, { evidence });
          state.milestone?.();
        },
        actions: turnActions(state, active, nextPart),
        id, prompt: addressedPrompt(input, options), ...(files ? { attachments: files } : {}), model, ...(thinkingLevel === undefined ? {} : { thinkingLevel }), authorizationMode, document: options.document, requestId, signal: controller.signal,
        onContentDelta(content, detail) {
          if (!live() || active.previewExpired || !content) return;
          received();
          const message = current();
          updateChatMessage(state, messageId, { content: message.content + content, status: "streaming",
            ...(detail !== undefined ? { detail } : {}),
            parts: appendAiChatTextMessagePart(message.parts ?? [], "content", nextPart("content"), content) });
        },
        onReasoningDelta(content) {
          if (!live() || active.previewExpired || !content) return;
          received();
          updateChatMessage(state, messageId, { status: "streaming",
            parts: appendAiChatTextMessagePart(current().parts ?? [], "reasoning", nextPart("reasoning"), content) });
        },
        onReasoningEnd() {
          if (!live() || active.previewExpired) return;
          updateChatMessage(state, messageId, { parts: endAiChatReasoningMessagePart(current().parts ?? []) });
        },
        onTrace(entry) {
          if (state.destroyed || state.active !== active) return;
          const message = current();
          const parts = upsertAiChatTraceMessagePart(message.parts ?? [], entry);
          const references = readReferences(options.references, parts, entry, message.references);
          updateChatMessage(state, messageId, { parts, ...(references ? { references } : {}) });
        }
      });
      received();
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
      try {
        const { documentEvents, operationMessageIds } = state.snapshot;
        const result = finish?.() ?? (options.delivery && documentEvents.some(event => event.type === "operation" &&
          event.operation.committed && operationMessageIds[event.operation.id] === messageId) ? options.delivery() : undefined);
        if (result && !state.destroyed) retainCheckpoint(state, options, messageId, result);
      } catch { /* A detached editor no longer offers an outcome. */ }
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
      "session-failed", "busy", "closed", "document-mismatch", "invalid-response", "stale-revision", "stale-view", "permission-denied", "draft-discarded"].includes(error.code)) return error.code;
  return "session-failed";
}

/** Longest explanation shown under one answer. */
const explanationLimit = 500;

/** @param error - Unknown execution failure. @returns The explanation the application wrote for people, when it gave one. */
function readUserMessage(error: unknown): string | undefined {
  if (error === null || typeof error !== "object" || !("userMessage" in error) || typeof error.userMessage !== "string") return undefined;
  return error.userMessage.trim().slice(0, explanationLimit) || undefined;
}
