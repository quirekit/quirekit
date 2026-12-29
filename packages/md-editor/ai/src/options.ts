import type { QuireAiDocumentPanelOptions } from "@quirekit/ai-assistant/headless";
import type { MdEditorPanel, MdEditorPanelContext } from "@quirekit/md-editor/controls";
import { createMsfeDocumentSdk, MsfeAi } from "@quirekit/msfe-ai";
import { v4 as uuidv4 } from "uuid";
import { createMdEditorAiPorts } from "./ports";
import type { MdEditorAi, MdEditorAiOptions } from "./types";

/** Installed label, layout permissions and panel id are identical for both framework hosts. */
export const mdAssistantPanel = {
  id: "quirekit.ai", label: { "zh-CN": "AI 助手", en: "AI assistant" },
  icon: "bot", layouts: ["side", "wide", "page"]
} as const;

/**
 * @param options - Initial visibility of the editor panel.
 * @param view - Native view supplied by the framework binding.
 * @param destroy - Releases the shared page provider after the editor views unmount.
 * @returns A panel and its document extension installed as a single contribution.
 */
export function mdAssistantContribution<View extends Pick<MdEditorPanel, "mount"> | { render: (context: MdEditorPanelContext) => unknown }>(
  options: Pick<MdEditorAiOptions, "defaultOpen">, view: View, destroy: () => void
): MdEditorAi<Omit<MdEditorPanel, "mount"> & NoInfer<View>> {
  return {
    panel: { ...mdAssistantPanel, defaultOpen: options.defaultOpen ?? false, ...view },
    extensions: [MsfeAi], destroy
  };
}

/**
 * @param context - Current editor and native panel controls.
 * @param options - Document identity and first-party assistant features.
 * @returns Shared SDK connection, change navigation and Markdown download behavior.
 */
export function mdAssistantOptions(context: MdEditorPanelContext,
  options: Pick<MdEditorAiOptions, "agent" | "images" | "documentKey" | "diagnostics"> = {}):
  Omit<QuireAiDocumentPanelOptions, "ownerDocument" | "connection" | "settings" | "storage"> {
  return {
    createDocument: ({ authorizeWrite, documentKey }) => createMsfeDocumentSdk(context.editor, {
      documentId: documentKey ?? `md-document-${uuidv4()}`,
      ...(options.agent === undefined ? {} : { agent: options.agent }),
      ports: createMdEditorAiPorts(context.ownerDocument, options.images),
      authorizeWrite
    }),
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
    maxModelTurns: 24, locale: context.locale,
    ...(options.diagnostics === undefined ? {} : { diagnostics: options.diagnostics }),
    locateChange: (_review, change) => {
      const range = change.candidate ?? change.source;
      if (range !== undefined) context.reveal(range);
    },
    layouts: mdAssistantPanel.layouts, onLayoutChange: layout => context.setLayout(layout),
    onClose: () => context.close()
  };
}
