// @vitest-environment happy-dom
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { resolveQuireAiModelConnection } from "@quirekit/ai-assistant/headless";
import { createMdEditor } from "@quirekit/md-editor";
import { EditorSelection, type MdEditorPanelContext } from "@quirekit/md-editor/controls";
import { createMsfeDocumentSdk, MsfeAi } from "@quirekit/msfe-ai";
import { createMdEditorAi as vue } from "./index";
import { createMdEditorAi as react } from "./react";

// Observe the installed SDK while keeping the document, authorization, review and session code live.
vi.mock("@quirekit/msfe-ai", async importOriginal => {
  const actual = await importOriginal<typeof import("@quirekit/msfe-ai")>();
  return {
    ...actual,
    createMsfeDocumentSdk: vi.fn((...args: Parameters<typeof createMsfeDocumentSdk>) => {
      const sdk = actual.createMsfeDocumentSdk(...args);
      return { ...sdk, destroy: vi.fn(() => sdk.destroy()) };
    })
  };
});

it.each([["Vue", vue], ["React", react]] as const)(
  "%s retains one native conversation through presentation changes and releases its document on unmount",
  async (_framework, create) => {
    const connection = vi.fn(() => resolveQuireAiModelConnection());
    const assistant = create({ ownerDocument: document, storage: localStorage, connection, defaultOpen: true });
    expect(assistant.panel.defaultOpen).toBe(true);
    expect(assistant.extensions).toEqual([MsfeAi]);
    expect(connection).not.toHaveBeenCalled();

    const parent = document.body.appendChild(document.createElement("div"));
    const frame = document.body.appendChild(document.createElement("div"));
    const editor = createMdEditor({ parent, markdown: "项目进展", extensions: assistant.extensions });
    const context: MdEditorPanelContext = {
      editor, ownerDocument: document, locale: "zh-CN", layout: "side",
      close: vi.fn(), setLayout: vi.fn(), reveal: vi.fn()
    };
    const panel = assistant.panel;
    const view = "mount" in panel ? panel.mount(context) : undefined;
    const root = view ? undefined : createRoot(frame);
    const release = vi.fn(() => { view?.destroy(); root?.unmount(); });
    try {
      if (view) frame.append(view.element);
      if ("render" in panel) root!.render(panel.render(context));
      await vi.waitFor(() => expect(frame.querySelector("[data-ai-chat-workspace]")).not.toBeNull(), { timeout: 5000 });
      const updated = { ...context, locale: "en", layout: "page" } as const;
      view?.update(updated);
      if ("render" in panel) root!.render(panel.render(updated));
      expect(connection).toHaveBeenCalledTimes(1);

      const sdk = vi.mocked(createMsfeDocumentSdk).mock.results[0]!.value as ReturnType<typeof createMsfeDocumentSdk>;
      editor.setSelection(EditorSelection.single(0, 2));
      expect(sdk.selectionReference!.read()?.excerpt).toBe("项目");
      const request = sdk.captureRequest();
      const result = await sdk.invoke({ toolName: "document_edit", operationId: "change", requestId: request.id,
        input: { operations: [{ op: "replace_text", block: "b1", find: "进展", replace: "完成" }] } });
      expect(result.summary).toContain("Applied 1 operation(s).");
      expect(editor.getMarkdown()).toBe("项目完成");
      expect(sdk.reviewRequest(request.id)).toBe(true);

      release();
      await vi.waitFor(() => expect(sdk.destroy).toHaveBeenCalledTimes(1));
      expect(createMsfeDocumentSdk).toHaveBeenCalledTimes(1);
      expect(frame.childElementCount).toBe(0);
    } finally {
      if (!release.mock.calls.length) release();
      assistant.destroy();
      editor.destroy();
      parent.remove();
      frame.remove();
      vi.clearAllMocks();
    }
  }
);
