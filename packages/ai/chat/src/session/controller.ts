import { createAiChatModelOptions, resolveAiChatSelectedModel } from "../model-selection";
import type { AiChatController, AiChatSnapshot, AiChatWorkspaceOptions } from "../types";
import { clearQueued, enqueueDraft, withdrawQueued } from "./queue";
import { acceptDocumentEvent, createChatId, publish } from "./state";
import { submitChatTurn } from "./turn";
import type { ChatState } from "./types";
import { createDraftSelection } from "./selection";

/** Create a conversation independently of a framework, sidebar or current viewport.
 * @param options - Application-owned document and harness ports.
 * @returns Retained headless controller.
 */
export function createAiChatController(options: AiChatWorkspaceOptions): AiChatController {
  const models = createAiChatModelOptions(options.primaryModel, options.availableModels);
  const state: ChatState = {
    selection: options.document.selectionReference && createDraftSelection(options.document.selectionReference),
    destroyed: false, resetting: false, active: undefined, queue: new Map(), listeners: new Set(),
    snapshot: Object.freeze({ conversationId: createChatId("conversation"), draft: "", messages: [], models,
      selectedModelId: options.primaryModel.id, authorizationMode: options.defaultAuthorizationMode ?? "request-approval",
      reviews: [], documentEvents: [], operationMessageIds: {}, ...restored(options.restore), pending: false, queued: [] })
  };
  const unsubscribe = options.document.subscribe(event => acceptDocumentEvent(state, event));
  let preferenceRevision = 0;
  let resetting: Promise<void> | undefined;
  let destruction: Promise<void> | undefined;
  void restorePreferences();
  const controller: AiChatController = {
    options,
    selectionReference: state.selection,
    getSnapshot: () => state.snapshot,
    subscribe(listener) { state.listeners.add(listener); return () => { state.listeners.delete(listener); }; },
    setDraft(text) { publish(state, { draft: text }); },
    selectModel(id) {
      if (state.snapshot.pending || state.destroyed) return;
      preferenceRevision += 1;
      const selectedModelId = resolveAiChatSelectedModel(models, id).id;
      publish(state, { selectedModelId });
      void Promise.resolve().then(() => options.modelSelectionStore?.saveSelectedModelId(selectedModelId)).catch(() => undefined);
    },
    selectAuthorizationMode(mode) {
      if (state.snapshot.pending || state.destroyed) return;
      preferenceRevision += 1;
      publish(state, { authorizationMode: mode });
      void Promise.resolve().then(() => options.authorizationModeStore?.saveAuthorizationMode(mode)).catch(() => undefined);
    },
    submit() {
      if (state.destroyed || state.resetting || state.active || state.queue.size || !state.snapshot.draft.trim()) return Promise.resolve();
      preferenceRevision += 1;
      return submitChatTurn(state, options);
    },
    enqueue: () => enqueueDraft(state, options),
    withdrawQueued: id => withdrawQueued(state, options, id),
    resumeQueue() {
      const next = state.queue.values().next().value;
      if (!next || state.destroyed || state.resetting || state.active) return Promise.resolve();
      return submitChatTurn(state, options, next);
    },
    stop() { state.active?.controller.abort(); },
    decidePreview(id, decision) { return options.document.decidePreview(id, decision); },
    reset() {
      if (state.destroyed) return Promise.resolve();
      if (resetting !== undefined) return resetting;
      preferenceRevision += 1;
      state.resetting = true;
      const active = state.active;
      resetting = Promise.resolve().then(async () => {
        await active?.settled;
        if (state.destroyed) return;
        try {
          await options.responder.reset();
          state.selection?.reset();
          publish(state, { conversationId: createChatId("conversation"), messages: [], reviews: [], documentEvents: [], operationMessageIds: {}, errorCode: undefined });
        } catch { publish(state, { errorCode: "session-failed" }); }
      }).finally(() => {
        state.resetting = false;
        resetting = undefined;
        publish(state, { pending: false });
      });
      active?.controller.abort();
      clearQueued(state, options);
      publish(state, { queued: [], pending: true });
      return resetting;
    },
    destroy() {
      if (destruction !== undefined) return destruction;
      const active = state.active;
      destruction = Promise.resolve().then(() => options.responder.destroy()).then(() => active?.settled).then(() => undefined);
      state.destroyed = true;
      active?.controller.abort();
      clearQueued(state, options);
      unsubscribe();
      state.selection?.destroy();
      options.document.destroy();
      state.listeners.clear();
      state.snapshot = Object.freeze({ ...state.snapshot, ...restored(state.snapshot), pending: false, queued: [] });
      return destruction;
    }
  };
  return controller;

  /** Restore preferences without overriding a newer user selection or active turn. */
  async function restorePreferences(): Promise<void> {
    const revision = preferenceRevision;
    const [model, authorization] = await Promise.allSettled([
      Promise.resolve().then(() => options.modelSelectionStore?.loadSelectedModelId()),
      Promise.resolve().then(() => options.authorizationModeStore?.loadAuthorizationMode())
    ]);
    if (state.destroyed || state.snapshot.pending || preferenceRevision !== revision) return;
    publish(state, {
      selectedModelId: model.status === "fulfilled" ? resolveAiChatSelectedModel(models, model.value).id : options.primaryModel.id,
      authorizationMode: authorization.status === "fulfilled" && authorization.value !== undefined
        ? authorization.value : options.defaultAuthorizationMode ?? "request-approval"
    });
  }
}

/** @param restore - Earlier displayed conversation. @returns Snapshot fields that settle what the earlier SDK left open. */
function restored(restore: AiChatWorkspaceOptions["restore"]): Partial<AiChatSnapshot> {
  if (restore === undefined) return {};
  return {
    ...restore,
    messages: restore.messages.map(message => message.pending || message.status === "pending" || message.status === "streaming"
      ? { ...message, pending: false, status: "stopped" as const } : message),
    reviews: restore.reviews.map(review => review.state === "pending" ? { ...review, state: "expired" as const } : review)
  };
}
