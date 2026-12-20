import { createAiChatController, mountAiChatWorkspace, type AiChatController, type AiChatLayout, type AiChatWorkspaceMount } from "@quirekit/ai-chat";
import { createQuireAiStoredSessions } from "@quirekit/ai-orchestrator-pi";
import { defaultTheme } from "@quirekit/ui";
import { createQuireAiDisconnectedResponder } from "../responder/disconnected";
import { createQuireAiPiResponder } from "../responder/pi";
import { createQuireAiAuthorizationModeStore } from "../stores/authorization";
import { createQuireAiIndexedDbConversationLibrary, createQuireAiIndexedDbSessionFiles, openQuireAiConversationDatabase } from "../stores/conversations";
import { createQuireAiModelSelectionStore } from "../stores/model-selection";
import { quireAiSkillSlashCommands } from "./slash";
import type { QuireAiDocumentPanel, QuireAiDocumentPanelOptions } from "./types";

/**
 * Mounts the assistant beside one document: its SDK, the document's stored conversations, a responder that keeps each
 * conversation's model memory, and the workspace. The model connection resolves when the panel mounts.
 * @param options - Document, connection, storage and panel controls.
 * @returns Panel element and its lifecycle.
 */
export function mountQuireAiDocumentPanel(options: QuireAiDocumentPanelOptions): QuireAiDocumentPanel {
  const element = options.ownerDocument.createElement("div");
  element.className = "qk-ai-document-panel";
  element.style.cssText = "display:flex;flex-direction:column;min-height:0;height:100%";
  let locale = options.locale;
  let theme = options.theme ?? defaultTheme;
  let layout: AiChatLayout = "side";
  let controller: AiChatController | undefined;
  let workspace: AiChatWorkspaceMount | undefined;
  let document: ReturnType<QuireAiDocumentPanelOptions["createDocument"]> | undefined;
  let destroyed = false;
  let unsubscribe: () => void = () => undefined;
  let started: () => void = () => undefined;
  const ready = new Promise<void>(resolve => { started = resolve; });

  let database: ReturnType<typeof openQuireAiConversationDatabase> | undefined;
  let documentKey: string | undefined;
  let keyRead = false;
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
      if (!keyRead) {
        keyRead = true;
        documentKey = typeof options.documentKey === "function" ? options.documentKey() : options.documentKey;
        database = documentKey === undefined ? undefined : openQuireAiConversationDatabase(options.conversationDatabase);
      }
      // The authorization mode is read again at every write: approval reviews each request at its end.
      document = options.createDocument({
        authorizeWrite: () => ({ allowed: true, review: controller?.getSnapshot().authorizationMode !== "full-access" }), documentKey
      });
      const responder = models.resolveAgentRuntime === undefined ? createQuireAiDisconnectedResponder()
        : createQuireAiPiResponder(models.resolveAgentRuntime, {
          systemPrompt: document!.instructions(), maxModelTurns: options.maxModelTurns, autoCompactWindow: options.autoCompactWindow,
          ...(options.maxIdleTurns === undefined ? {} : { maxIdleTurns: options.maxIdleTurns }),
          ...(options.maxHelpers === undefined ? {} : { maxHelpers: options.maxHelpers }),
          ...(database === undefined ? {} : { sessions: createQuireAiStoredSessions(createQuireAiIndexedDbSessionFiles(database)) })
        });
      controller = createAiChatController({
        document: document!, responder,
        primaryModel: models.primaryModel,
        ...(models.availableModels === undefined ? {} : { availableModels: models.availableModels }),
        providerStatus: models.providerStatus,
        ...(options.settings ? { providerSettings: { open: options.settings.open.bind(options.settings) } } : {}),
        modelSelectionStore: createQuireAiModelSelectionStore(options.storage),
        authorizationModeStore: createQuireAiAuthorizationModeStore(options.storage),
        defaultAuthorizationMode: "request-approval",
        ...(database === undefined ? {} : { conversations: createQuireAiIndexedDbConversationLibrary(database), documentKey }),
        ...(options.skills === undefined ? {} : { slashCommands: quireAiSkillSlashCommands(options.skills) }),
        ...(options.diagnostics === undefined ? {} : { diagnostics: options.diagnostics }),
        ...(options.locateChange === undefined ? {} : { locateChange: options.locateChange }),
        ...(options.startPage === undefined ? {} : { startPage: options.startPage }),
        ...options.workspaceOptions,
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
      workspace = mountAiChatWorkspace({ ownerDocument: options.ownerDocument, controller, theme, ...mountState() });
      element.append(workspace.element);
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
    workspace?.destroy();
    workspace = undefined;
    void controller?.destroy().catch(() => undefined);
    controller = undefined;
    document?.destroy();
    document = undefined;
    start(restore);
  }

  start();

  /** @returns Host facts the workspace follows. */
  function mountState() {
    return { locale, layout, layouts: options.layouts ?? [], onClose: options.onClose, onLayoutChange: options.onLayoutChange };
  }

  return {
    element,
    update(state) {
      locale = state.locale;
      if (state.theme !== undefined) theme = state.theme;
      if (state.layout !== undefined) layout = state.layout;
      workspace?.update({ theme, ...mountState() });
    },
    async ask(text) {
      await ready;
      if (destroyed || controller === undefined) return false;
      controller.setDraft(text);
      if (controller.getSnapshot().pending) return controller.enqueue();
      // The turn runs on; the host learns of it through the conversation, not by waiting here.
      void controller.submit();
      return true;
    },
    reconnect,
    destroy() {
      destroyed = true;
      unsubscribe();
      workspace?.destroy();
      void controller?.destroy().catch(() => undefined);
      document?.destroy();
      element.remove();
    }
  };
}
