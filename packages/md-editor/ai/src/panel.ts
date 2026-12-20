import { mountQuireAiDocumentPanel, type QuireAiModelConnection, type QuireAiProviderSettingsHandle } from "@quirekit/ai-assistant";
import type { MdEditorPanelContext, MdEditorPanelMount } from "@quirekit/md-editor/vue";
import { createMsfeDocumentSdk } from "@quirekit/msfe-ai";
import { v4 as uuidv4 } from "uuid";
import { createMdEditorAiPorts } from "./ports";
import type { MdEditorAiOptions } from "./types";

/** Model turns one request may take: reading, edits with figures that may need a corrected retry, and comment replies. */
const modelTurns = 24;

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
    ownerDocument: context.ownerDocument,
    createDocument: ({ authorizeWrite, documentKey }) => createMsfeDocumentSdk(context.editor, {
      documentId: documentKey ?? `md-document-${uuidv4()}`,
      ...(options.agent === undefined ? {} : { agent: options.agent }),
      ports: createMdEditorAiPorts(context.ownerDocument, options.images),
      authorizeWrite
    }),
    connection,
    workspaceOptions: {
      delivery: () => ({
        title: context.locale === "zh-CN" ? "已更新 Markdown" : "Markdown updated",
        async download() {
          const anchor = context.ownerDocument.createElement("a");
          const url = URL.createObjectURL(new Blob([context.editor.getMarkdown()], { type: "text/markdown;charset=utf-8" }));
          anchor.href = url;
          anchor.download = "document.md";
          try { anchor.click(); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
        }
      })
    },
    ...(options.documentKey === undefined ? {} : { documentKey: options.documentKey }),
    settings, storage: options.storage, maxModelTurns: modelTurns, locale: context.locale,
    ...(options.diagnostics === undefined ? {} : { diagnostics: options.diagnostics }),
    locateChange: (_review, change) => {
      const range = change.candidate ?? change.source;
      if (range !== undefined) context.reveal(range);
    },
    layouts: ["side", "wide", "page"], onLayoutChange: layout => context.setLayout(layout),
    onClose: () => context.close()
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
