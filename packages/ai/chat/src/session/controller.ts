import { attachmentIssue, policy } from "../attachments/policy";
import { createAiChatModelOptions } from "../model-selection";
import type { AiChatController, AiChatSnapshot, AiChatWorkspaceOptions } from "../types";
import { clearQueued, enqueueDraft, hasDraftContent, withdrawQueued } from "./queue";
import { acceptDocumentEvent, createChatId, publish, restoredConversation } from "./state";
import { followReviews } from "./reviews";
import { submitChatTurn } from "./turn";
import type { ChatState } from "./types";
import { createDraftSelection } from "./selection";
import { restoreChatCheckpoint } from "../conversations/checkpoint";
import { bindChatConversations } from "../conversations/binding";
import { bindChatModelPreferences, chatContextLimitFor, chatThinkingLevelFor } from "./models";
import { manageFile } from "../attachments/library";
import { steerRunningTurn } from "./extras";
import { compactConversation } from "./compaction";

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
      selectedModelId: options.primaryModel.id, thinkingLevel: chatThinkingLevelFor(options.primaryModel, undefined), pinnedModelIds: [],
      contextLimit: chatContextLimitFor(options.primaryModel, undefined, options.defaultContextTokens),
      // A saved approval requirement takes priority over the host default, even on a slow first load.
      authorizationMode: options.fixedAuthorizationMode ?? (options.authorizationModeStore ? "request-approval" : options.defaultAuthorizationMode ?? "request-approval"),
      reviews: [], documentEvents: [], operationMessageIds: {}, ...(options.restore ? restoredConversation(options.restore) : {}), pending: false, queued: [] })
  };
  const unsubscribe = options.document.subscribe(event => acceptDocumentEvent(state, event));
  followReviews(state, options.document);
  let preferenceRevision = 0;
  const modelPreferences = bindChatModelPreferences(state, options);
  let resetting: Promise<void> | undefined;
  let destruction: Promise<void> | undefined;
  void restorePreferences();
  /** Stops the running turn or compaction and empties the queue, resolving once both have settled. */
  const settle = async (): Promise<void> => {
    const active = state.active;
    active?.controller.abort();
    const { compacting } = state;
    compacting?.controller.abort();
    clearQueued(state, options);
    publish(state, { queued: [] });
    await active?.settled;
    await compacting?.settled;
  };
  const conversations = bindChatConversations(state, options, settle, modelPreferences);
  /** @param run - Conversation change, run while the controller shows it is busy. @returns Its completion. */
  const switching = (run: () => Promise<void>): Promise<void> => {
    if (state.destroyed) return Promise.resolve();
    state.resetting = true;
    publish(state, { pending: true });
    return run().catch(() => { publish(state, { errorCode: "session-failed" }); }).finally(() => {
      state.resetting = false;
      publish(state, { pending: false });
    });
  };
  state.milestone = conversations?.checkpoint;
  state.onTurnSettled = conversations && (() => { void conversations.save().catch(() => undefined); });
  // Restoring saved threads and generating a reply both publish pending. Only a live turn accepts queued input.
  const ready = conversations && switching(() => conversations.start());
  const controller: AiChatController = {
    options, ...(ready && { ready }),
    restoreCheckpoint: (messageId, resume) => restoreChatCheckpoint(state, options, conversations, messageId, resume),
    async manageFile(file, action, signal) {
      if (!await manageFile(state, options, file, action, signal)) return false;
      try { await conversations?.save(); }
      catch { publish(state, { errorCode: "session-failed" }); return false; }
      return true;
    },
    directPlan: (id, text) => id === state.active?.messageId + ":plan" && state.active
      ? steerRunningTurn(state, options, text) : Promise.resolve(false),
    stopHelper(id, index) {
      const cancel = state.active?.helperStops?.get(id + ":" + index);
      if (!cancel) return false;
      cancel();
      return true;
    },
    answerQuestion: (id, answers, draft) => state.active?.answer?.(id, answers, draft) ?? false,
    selectionReference: state.selection,
    getSnapshot: () => state.snapshot,
    subscribe(listener) { state.listeners.add(listener); return () => { state.listeners.delete(listener); }; },
    setDraft(text) { publish(state, { draft: text }); },
    setDraftAttachments(files) { publish(state, { draftAttachments: files }); },
    selectModel(id) {
      if (state.snapshot.pending || state.destroyed) return;
      modelPreferences.select(id);
    },
    selectThinkingLevel(level) {
      if (state.snapshot.pending || state.destroyed) return;
      modelPreferences.selectThinkingLevel(level);
    },
    selectContextLimit(limit) {
      if (state.snapshot.pending || state.destroyed) return;
      modelPreferences.selectContextLimit(limit);
    },
    pinModel(id, pinned) { if (!state.destroyed) modelPreferences.pin(id, pinned); },
    cycleModel() { if (!state.snapshot.pending && !state.destroyed) modelPreferences.cycle(); },
    steer: () => steerRunningTurn(state, options),
    compactConversation: focus => compactConversation(state, options, focus),
    branchConversation(messageId) {
      if (!conversations || state.snapshot.pending || state.destroyed) return Promise.resolve();
      return switching(() => conversations.branch(messageId));
    },
    selectAuthorizationMode(mode) {
      if (state.snapshot.pending || state.destroyed || options.fixedAuthorizationMode) return;
      preferenceRevision += 1;
      publish(state, { authorizationMode: mode });
      void Promise.resolve().then(() => options.authorizationModeStore?.saveAuthorizationMode(mode)).catch(() => undefined);
    },
    submit(input) {
      if (state.destroyed || state.resetting || state.active || state.compacting || state.queue.size || !hasDraftContent(state, input)) return Promise.resolve();
      if (input?.attachments?.length && (options.attachments === false || attachmentIssue(input.attachments, policy(options.attachments), state.snapshot.selectedModelId))) return Promise.resolve();
      preferenceRevision += 1;
      modelPreferences.touch();
      return submitChatTurn(state, options, undefined, undefined, input);
    },
    enqueue: input => enqueueDraft(state, options, input),
    withdrawQueued: id => withdrawQueued(state, options, id),
    resumeQueue() {
      const next = state.queue.values().next().value;
      if (!next || state.destroyed || state.resetting || state.active || state.compacting) return Promise.resolve();
      return submitChatTurn(state, options, next);
    },
    stop() {
      state.active?.controller.abort();
      state.compacting?.controller.abort();
    },
    decidePreview(id, decision) { return options.document.decidePreview(id, decision); },
    openConversation(id) {
      if (state.resetting) return Promise.resolve();
      if (!conversations) return id === undefined ? controller.reset() : Promise.resolve();
      preferenceRevision += 1;
      return switching(() => conversations.open(id));
    },
    renameConversation: (id, title) => conversations?.rename(id, title) ?? Promise.resolve(),
    pinConversation: (id, pinned) => conversations?.pin(id, pinned) ?? Promise.resolve(),
    removeConversation(id) { return conversations && !state.resetting ? switching(() => conversations.remove(id)) : Promise.resolve(); },
    reset() {
      if (state.destroyed) return Promise.resolve();
      if (conversations) return controller.openConversation(undefined);
      if (resetting !== undefined) return resetting;
      preferenceRevision += 1;
      state.resetting = true;
      const { active, compacting } = state;
      resetting = Promise.resolve().then(async () => {
        await active?.settled;
        await compacting?.settled;
        if (state.destroyed) return;
        try {
          await options.responder.reset();
          state.selection?.reset();
          publish(state, { conversationId: createChatId("conversation"), outcome: undefined, checkpoints: [], draftAttachments: [], messages: [], reviews: [], documentEvents: [], operationMessageIds: {}, errorCode: undefined });
        } catch { publish(state, { errorCode: "session-failed" }); }
      }).finally(() => {
        state.resetting = false;
        resetting = undefined;
        publish(state, { pending: false });
      });
      active?.controller.abort();
      compacting?.controller.abort();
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
      state.compacting?.controller.abort();
      clearQueued(state, options);
      unsubscribe();
      state.selection?.destroy();
      options.document.destroy();
      state.listeners.clear();
      state.snapshot = Object.freeze({ ...state.snapshot, ...restoredConversation(state.snapshot), outcome: undefined, checkpoints: [], pending: false, compacting: false, queued: [] });
      return destruction;
    }
  };
  return controller;

  /** Restore preferences without overriding a newer user selection or active turn. */
  async function restorePreferences(): Promise<void> {
    const revision = preferenceRevision;
    void modelPreferences.restore();
    if (options.fixedAuthorizationMode !== undefined) return;
    const authorization = await Promise.resolve().then(() => options.authorizationModeStore?.loadAuthorizationMode()).then(
      value => value, () => "request-approval" as const);
    // Conversation discovery is also marked pending, but only an accepted turn or a newer
    // explicit choice owns its policy. Opening the history must not discard the saved one.
    if (state.destroyed || state.active || preferenceRevision !== revision) return;
    publish(state, { authorizationMode: authorization ?? options.defaultAuthorizationMode ?? "request-approval" });
  }
}
