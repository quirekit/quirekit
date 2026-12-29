// @vitest-environment happy-dom
import { createApp, h, nextTick } from "vue";
import { expect, it, vi } from "vitest";
import type { AiChatCompaction } from "../../conversations/types";
import Marker from "./marker.vue";

const done: AiChatCompaction = { id: "c", status: "completed", startedAt: 1_000, endedAt: 15_000, before: 367_616, after: 41_000, summary: "第三节待补原因。",
  requests: ["第一条", "第二条", "第三条"], plan: { done: ["核对明细"], remaining: ["补全第三节", "更新目录"] } };

/** @param compaction - State to show. @param locale - Language. @returns The mounted marker and its intents. */
function mount(compaction: AiChatCompaction | undefined, locale: "zh-CN" | "en" = "zh-CN") {
  const root = document.createElement("div"), stop = vi.fn(), retry = vi.fn();
  document.body.append(root);
  const app = createApp({ render: () => h(Marker, { compaction, locale, stoppable: true, retryable: true, onStop: stop, onRetry: retry }) });
  app.mount(root);
  return { root, stop, retry, close() { app.unmount(); root.remove(); } };
}

it("shows the sizes and expands to what the model continues from", async () => {
  const view = mount(done);
  try {
    expect(view.root.textContent).toContain("上下文已压缩368K → 约 41K");
    expect(view.root.textContent).not.toContain("第三节待补原因");
    view.root.querySelector("button")!.click();
    await vi.waitFor(() => expect(view.root.textContent).toContain("第三节待补原因"));
    expect(view.root.textContent).toContain("用时 14 秒");
    expect(view.root.textContent).not.toContain("第三条");
    [...view.root.querySelectorAll("button")].find(button => button.textContent?.includes("查看其余 1 条"))!.click();
    await nextTick();
    expect(view.root.textContent).toContain("第三条");
    expect(view.root.querySelector("[data-next]")?.textContent).toContain("补全第三节");
  } finally { view.close(); }
});

it("offers to stop a running compaction and to retry a failed one", () => {
  const running = mount({ id: "c", status: "running", startedAt: Date.now() - 8_000 }, "en");
  expect(running.root.textContent).toContain("Compacting context8s");
  running.root.querySelector("button")!.click();
  expect(running.stop).toHaveBeenCalledOnce();
  running.close();
  const failed = mount({ id: "c", status: "failed", startedAt: 1 });
  expect(failed.root.textContent).toContain("压缩失败，原对话没有变化");
  failed.root.querySelector("button")!.click();
  expect(failed.retry).toHaveBeenCalledOnce();
  failed.close();
});

it("keeps an older marker as one line without a disclosure", () => {
  const view = mount(undefined);
  expect(view.root.textContent).toBe("上下文已压缩");
  expect(view.root.querySelector("button")).toBeNull();
  view.close();
});

it("puts the person's words and plan above the summary, and names its fixed headings in their language", async () => {
  const view = mount({ ...done, summary: "## Goal\n整理导览\n\n## 其他\nGoal 不变" });
  try {
    view.root.querySelector("button")!.click();
    await vi.waitFor(() => expect(view.root.textContent).toContain("整理导览"));
    const text = view.root.textContent!;
    expect(text.indexOf("保留的原话")).toBeLessThan(text.indexOf("当前计划"));
    expect(text.indexOf("当前计划")).toBeLessThan(text.indexOf("摘要"));
    expect(text).toContain("目标");
    expect(text).toContain("Goal 不变");
  } finally { view.close(); }
});
