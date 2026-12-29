// @vitest-environment happy-dom
import { createApp, h, nextTick } from "vue";
import { expect, it, vi } from "vitest";
import { createAiChatController } from "../../session/controller";
import { createChatFixture } from "../../session/fixture.test-support";
import type { AiChatResponderRequest } from "../../types";
import Workspace from "../workspace.vue";

/** @returns A live chat with a controllable stream and the real disclosure components. */
function stream() {
  let request!: AiChatResponderRequest;
  const fixture = createChatFixture({ respond: value => new Promise((_, reject) => {
    request = value;
    value.signal.addEventListener("abort", () => reject(new DOMException("Stopped", "AbortError")), { once: true });
  }) });
  const controller = createAiChatController(fixture.options);
  const root = document.createElement("div");
  document.body.append(root);
  const app = createApp({ render: () => h(Workspace, { controller, locale: "zh-CN" }) });
  app.mount(root);
  controller.setDraft("检查第二段");
  const done = controller.submit();
  /** Opens the summary line of the latest steps, as a reader who wants to follow the thoughts does. */
  const follow = async () => {
    await nextTick();
    const line = [...root.querySelectorAll<HTMLElement>("[data-ai-process]")].at(-1)!.closest("button")!;
    if (line.getAttribute("aria-expanded") !== "true") line.click();
    await nextTick();
  };
  return {
    request, controller, done, follow,
    /** @returns Reasoning disclosures in arrival order. */
    buttons: () => Array.from(root.querySelectorAll<HTMLButtonElement>('[data-kind="reasoning"] button[aria-expanded]')),
    /** Release the captured request even if an assertion failed. */
    async close() { controller.stop(); await done; app.unmount(); root.remove(); await controller.destroy(); }
  };
}

it("opens the newest reasoning block, respects manual collapse and closes at its own stream boundary", async () => {
  const view = stream();
  try {
    view.request.onReasoningDelta("核对第二段");
    await view.follow();
    const first = view.buttons()[0]!;
    await vi.waitFor(() => expect(first.getAttribute("aria-expanded")).toBe("true"));
    first.focus(); first.click(); await nextTick();
    view.request.onReasoningDelta("和附注。");
    await nextTick();
    await vi.waitFor(() => expect(first.getAttribute("aria-expanded")).toBe("false"));
    first.click(); await nextTick();
    await vi.waitFor(() => expect(first.getAttribute("aria-expanded")).toBe("true"));
    view.request.onReasoningEnd?.();
    await nextTick();
    expect(view.controller.getSnapshot().pending).toBe(true);
    await vi.waitFor(() => expect(first.getAttribute("aria-expanded")).toBe("false"));
    expect(document.activeElement).toBe(first);
    view.request.onReasoningDelta("检查最后一个引用。");
    await nextTick();
    await vi.waitFor(() => expect(view.buttons().map(button => button.getAttribute("aria-expanded"))).toEqual(["false", "true"]));
    view.request.onContentDelta("已经核对");
    await nextTick();
    await vi.waitFor(() => expect(view.buttons().map(button => button.getAttribute("aria-expanded"))).toEqual(["false", "false"]));
    first.click(); await nextTick();
    view.request.onContentDelta("完毕。");
    await nextTick();
    await vi.waitFor(() => expect(first.getAttribute("aria-expanded")).toBe("true"));
  } finally { await view.close(); }
});

it("closes before a tool runs, follows the next block and leaves it available after a stop", async () => {
  const view = stream();
  try {
    view.request.onReasoningDelta("检查修改范围。");
    await view.follow();
    await vi.waitFor(() => expect(view.buttons()[0]?.getAttribute("aria-expanded")).toBe("true"));
    view.request.onTrace({ id: "edit", runId: view.request.id, kind: "tool-call", status: "running",
      toolName: "document_edit", label: "Edit", startedAt: new Date().toISOString() });
    await nextTick();
    await vi.waitFor(() => expect(view.buttons()[0]?.getAttribute("aria-expanded")).toBe("false"));
    view.request.onReasoningDelta("核对修改。");
    await nextTick();
    const last = view.buttons().at(-1)!;
    await vi.waitFor(() => expect(last.getAttribute("aria-expanded")).toBe("true"));
    view.controller.stop(); await view.done; await nextTick();
    await vi.waitFor(() => expect(last.getAttribute("aria-expanded")).toBe("false"));
    last.click(); await nextTick();
    await vi.waitFor(() => expect(last.getAttribute("aria-expanded")).toBe("true"));
  } finally { await view.close(); }
});
