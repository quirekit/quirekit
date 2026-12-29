import { mountQuireAiDocumentPanel, type QuireAiModelConnection, type QuireAiProviderSettingsHandle } from "@quirekit/ai-assistant";
import type { MdEditorPanelContext, MdEditorPanelMount } from "@quirekit/md-editor/vue";
import { mdAssistantOptions } from "./options";
import type { MdEditorAiOptions } from "./types";

/**
 * Mounts the assistant beside one editor: a document SDK on the editor and, when the host names the document, its
 * stored conversations. The model connection resolves on first open, so nothing is contacted before that.
 * @param context - Editor and frame controls from MD Editor.
 * @param options - Host configuration.
 * @param settings - Provider settings shared by the page.
 * @param connection - Model connection, resolved again after the person changes their models.
 * @param mounted - Rebuilds of the mounted panels, run after the person changes their models.
 * @returns Panel content and its lifecycle.
 */
export function mountMdEditorAiPanel(context: MdEditorPanelContext, options: MdEditorAiOptions, settings: QuireAiProviderSettingsHandle | undefined,
  connection: () => Promise<QuireAiModelConnection>, mounted: Set<() => void>): MdEditorPanelMount {
  const panel = mountQuireAiDocumentPanel({
    ...mdAssistantOptions(context, options),
    ownerDocument: context.ownerDocument, settings, storage: options.storage, connection,
  });
  panel.element.classList.add("md-editor-ai");
  const reconnect = () => panel.reconnect();
  mounted.add(reconnect);
  return {
    element: panel.element,
    update: state => panel.update({ locale: state.locale, layout: state.layout }),
    destroy: () => { mounted.delete(reconnect); panel.destroy(); }
  };
}
