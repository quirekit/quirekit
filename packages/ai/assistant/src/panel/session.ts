import { createAiChatController, type AiChatController } from "@quirekit/ai-chat/session";
import { createQuireAiStoredSessions } from "@quirekit/ai-orchestrator-pi";
import { createQuireAiDisconnectedResponder } from "../responder/disconnected";
import { createQuireAiPiResponder } from "../responder/pi";
import { createQuireAiAuthorizationModeStore } from "../stores/authorization";
import { createQuireAiIndexedDbConversationLibrary, createQuireAiIndexedDbSessionFiles, openQuireAiConversationDatabase } from "../stores/conversations";
import { createQuireAiModelSelectionStore } from "../stores/model-selection";
import { quireAiSkillSlashCommands } from "./slash";
import type { QuireAiDocumentPanelOptions, QuireAiDocumentSession, QuireAiWorkspaceSessionOptions } from "./types";

/**
 * One session owns the SDK, approval policy and conversation for a document across presentation changes.
 * @param options - Document and connection supplied by the product.
 * @param attach - Present a connected controller and return its view cleanup.
 * @returns Session commands and lifetime.
 */
export function createQuireAiDocumentSession(
  options: QuireAiDocumentPanelOptions | QuireAiWorkspaceSessionOptions, attach: (controller: AiChatController) => () => void
): QuireAiDocumentSession {
  let detach: (() => void) | undefined;
  let controller: AiChatController | undefined;
  let destroyed = false;
  let unsubscribe: () => void = () => undefined;
  let started: () => void = () => undefined;
  const ready = new Promise<void>(resolve => { started = resolve; });

  const createWorkspace = "createWorkspace" in options ? options.createWorkspace : documentWorkspace(options);
  let generation = 0;
  let reconnectWhenIdle = false;

  /**
   * Builds the conversation on a model connection: the document SDK, the responder and the workspace. A reconnect
   * builds it again on the new connection and carries the open conversation over.
   * @param restore - Conversation shown before the reconnect.
   */
  function start(restore?: ReturnType<AiChatController["getSnapshot"]>): void {
    const attempt = ++generation;
    void options.connection().then(models => {
      if (destroyed || attempt !== generation) return;
      const workspace = createWorkspace({
        models, storage:options.storage, settings:options.settings,
        getAuthorizationMode: () => controller?.getSnapshot().authorizationMode ?? "request-approval"
      });
      // The controller owns both ports from here, including their disposal on reconnect.
      controller = createAiChatController({
        ...workspace,
        ...(restore ? { restore: {
          conversationId: restore.conversationId, messages: restore.messages, reviews: restore.reviews,
          documentEvents: restore.documentEvents, operationMessageIds: restore.operationMessageIds
        } } : {})
      });
      const draft = restore ? restore.draft : options.initialDraft;
      if (draft) controller.setDraft(draft);
      if (restore?.draftAttachments?.length) controller.setDraftAttachments(restore.draftAttachments);
      let pending = false;
      unsubscribe = controller.subscribe(snapshot => {
        if (snapshot.pending === pending) return;
        pending = snapshot.pending;
        options.onPendingChange?.(pending);
        // Settings saved during a request take effect once it ends, so the request is not cut off.
        if (!pending && reconnectWhenIdle) { reconnectWhenIdle = false; queueMicrotask(reconnect); }
      });
      detach = attach(controller);
      started();
    }).catch(error => {
      if (destroyed || attempt !== generation) return;
      started();
      if (options.onError) options.onError(error);
      else throw error;
    });
  }

  /** Rebuilds the conversation on the connection the host now resolves, keeping the open conversation. */
  function reconnect(): void {
    if (destroyed) return;
    if (controller?.getSnapshot().pending) { reconnectWhenIdle = true; return; }
    const restore = controller?.getSnapshot();
    unsubscribe();
    unsubscribe = () => undefined;
    detach?.();
    detach = undefined;
    void controller?.destroy().catch(() => undefined);
    controller = undefined;
    start(restore);
  }

  start();

  return {
    async ask(text) {
      await ready;
      const current = controller;
      if (current?.ready) await current.ready;
      if (destroyed || controller === undefined || current !== controller) return false;
      controller.setDraft(text);
      if (controller.getSnapshot().pending) return controller.enqueue();
      // The turn runs on; the host learns of it through the conversation, not by waiting here.
      void controller.submit();
      return true;
    },
    reconnect,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      unsubscribe();
      detach?.();
      void controller?.destroy().catch(() => undefined);
      started();
    }
  };
}

/**
 * @param options - One editor attachment and its identity.
 * @returns A factory retaining the document key and database across model changes.
 */
function documentWorkspace(options: QuireAiDocumentPanelOptions): QuireAiWorkspaceSessionOptions["createWorkspace"] {
  let database: ReturnType<typeof openQuireAiConversationDatabase> | undefined;
  let documentKey: string | undefined;
  let keyRead = false;
  return ({models, getAuthorizationMode}) => {
    if (!keyRead) {
      keyRead = true;
      documentKey = typeof options.documentKey === "function" ? options.documentKey() : options.documentKey;
      database = documentKey === undefined ? undefined : openQuireAiConversationDatabase(options.conversationDatabase);
    }
    // The authorization mode is read again at every write: approval reviews each request at its end.
    const document = options.createDocument({
      authorizeWrite: () => ({ allowed: true, review: getAuthorizationMode() !== "full-access" }), documentKey
    });
    const responder = models.resolveAgentRuntime === undefined ? createQuireAiDisconnectedResponder()
      : createQuireAiPiResponder(models.resolveAgentRuntime, {
        systemPrompt: document.instructions(), maxModelTurns: options.maxModelTurns, autoCompactWindow: options.autoCompactWindow,
        ...(options.maxIdleTurns === undefined ? {} : { maxIdleTurns: options.maxIdleTurns }),
        ...(options.maxHelpers === undefined ? {} : { maxHelpers: options.maxHelpers }),
        ...(database === undefined ? {} : { sessions: createQuireAiStoredSessions(createQuireAiIndexedDbSessionFiles(database)) })
      });
    return {
      document, responder,
      primaryModel: models.primaryModel,
      ...(models.availableModels === undefined ? {} : { availableModels: models.availableModels }),
      providerStatus: models.providerStatus,
      ...(options.autoCompactWindow === undefined ? {} : { defaultContextTokens: options.autoCompactWindow }),
      ...(options.settings ? { providerSettings: { open: options.settings.open.bind(options.settings) } } : {}),
      modelSelectionStore: createQuireAiModelSelectionStore(options.storage),
      authorizationModeStore: createQuireAiAuthorizationModeStore(options.storage),
      defaultAuthorizationMode: "request-approval",
      ...(database === undefined ? {} : { conversations: createQuireAiIndexedDbConversationLibrary(database), documentKey }),
      ...(options.skills === undefined ? {} : { slashCommands: quireAiSkillSlashCommands(options.skills) }),
      ...(options.diagnostics === undefined ? {} : { diagnostics: options.diagnostics }),
      ...(options.locateChange === undefined ? {} : { locateChange: options.locateChange }),
      ...(options.startPage === undefined ? {} : { startPage: options.startPage }),
      ...options.workspaceOptions
    };
  };
}
