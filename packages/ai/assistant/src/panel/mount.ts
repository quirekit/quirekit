import { mountAiChatWorkspace, type AiChatLayout, type AiChatWorkspaceMount } from "@quirekit/ai-chat";
import { defaultTheme } from "@quirekit/ui";
import { createQuireAiDocumentSession } from "./session";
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
  let operationResult = options.operationResult;
  let locale = options.locale;
  let theme = options.theme ?? defaultTheme;
  let layout: AiChatLayout = "side";
  let workspace: AiChatWorkspaceMount | undefined;
  const session = createQuireAiDocumentSession(options, controller => {
    workspace = mountAiChatWorkspace({ ownerDocument: options.ownerDocument, controller, theme, ...mountState() });
    element.append(workspace.element);
    return () => {
      workspace?.destroy();
      workspace = undefined;
    };
  });

  /** @returns Host facts the workspace follows. */
  function mountState() {
    return { operationResult, locale, layout, layouts: options.layouts ?? [], onClose: options.onClose, onLayoutChange: options.onLayoutChange };
  }

  return {
    element,
    update(state) {
      if ("operationResult" in state) operationResult = state.operationResult;
      locale = state.locale;
      if (state.theme !== undefined) theme = state.theme;
      if (state.layout !== undefined) layout = state.layout;
      workspace?.update({ theme, ...mountState() });
    },
    ask: session.ask,
    reconnect: session.reconnect,
    destroy() {
      session.destroy();
      element.remove();
    }
  };
}
