import { describe, expect, it, vi } from "vitest";
import { createAiChatController } from "../session/controller";
import { createChatFixture } from "../session/fixture.test-support";
import { chatComposerView, chatQueueLabels, chatWorkspaceShortcut } from "./presentation";
import { queueChatDraft } from "./submission";

/** @returns An open request allowing the draft to change while its steer offer remains unresolved. */
function setup() {
  const fixture = createChatFixture({ respond: request => new Promise((_, reject) => {
    request.signal.addEventListener("abort", () => reject(new Error("stopped")), { once: true });
  }) });
  let resolve!: (taken: boolean) => void;
  const steer = vi.fn(() => new Promise<boolean>(accept => { resolve = accept; }));
  const options = { ...fixture.options, responder: { ...fixture.options.responder, steer } };
  const controller = createAiChatController(options);
  controller.setDraft("first");
  const first = controller.submit();
  const finish = async () => { controller.stop(); await first; await controller.destroy(); };
  return { controller, options, steer, decline: () => resolve(false), finish };
}

describe("shared composer", () => {
  it("never falls back to queuing a different draft after a delayed steer", async () => {
    const { controller, decline, finish } = setup();
    const clear = vi.fn();
    try {
      controller.setDraft("request");
      const result = queueChatDraft(controller, controller.getSnapshot(), [], clear, true);
      controller.setDraft("unfinished");
      decline();
      expect(await result).toBe("stale");
      expect(controller.getSnapshot()).toMatchObject({ draft: "unfinished", queued: [] });
      expect(clear).not.toHaveBeenCalled();
    } finally { await finish(); }
  });

  it("queues a selection and its files rather than dropping the attachment on a steer", async () => {
    const { controller, options, steer, finish } = setup();
    try {
      const file = { id: "one", name: "a.png", mediaType: "image/png", size: 4, kind: "image" as const, data: "iVBO" };
      controller.setDraftAttachments([file]);
      const draft = controller.getSnapshot();
      expect(chatComposerView(options, draft, "en", true)).toMatchObject({ queue: true, generating: true, content: true });
      const result = await queueChatDraft(controller, draft, [], () => controller.setDraftAttachments([]), true);
      expect(result).toBe("queued");
      expect(steer).not.toHaveBeenCalled();
      expect(controller.getSnapshot()).toMatchObject({ queued: [{ attachments: [file] }], draftAttachments: [] });
      expect(chatQueueLabels(1, true, "zh-CN")).toMatchObject({ status: "已暂停 · 1 条", icon: "pause" });
    } finally { await finish(); }
  });

  it("leaves Escape to active fields and candidate menus and only closes a visible phone dialog", () => {
    const key = { key: "Escape" } as KeyboardEvent;
    expect(chatWorkspaceShortcut(key, false, false)).toBeUndefined();
    expect(chatWorkspaceShortcut(key, true, true)).toBe("close");
    for (const flag of [{ defaultPrevented: true }, { isComposing: true }, { repeat: true }, { keyCode: 229 }]) {
      expect(chatWorkspaceShortcut({ ...key, ...flag }, true, false)).toBeUndefined();
    }
    expect(chatWorkspaceShortcut({ ...key, key: "/", metaKey: true }, false, false)).toBe("cycle");
    expect(chatWorkspaceShortcut({ ...key, key: "/", ctrlKey: true }, false, true)).toBeUndefined();
  });
});
