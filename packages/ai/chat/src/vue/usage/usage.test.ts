// @vitest-environment happy-dom
import { createApp, h, nextTick } from "vue";
import { expect, it, vi } from "vitest";
import { createAiChatController } from "../../session/controller";
import { createChatFixture } from "../../session/fixture.test-support";
import type { AiChatExecutionTraceEntry } from "../../types";
import Workspace from "../workspace.vue";
import TaskUsage from "./task.vue";
import { summarizeRequests } from "../../session/usage/summary";
import { contextLimitChoices } from "../../session/usage/context";

const requests = [
  { attempt: 1, tools: ["skill_read", "skill_read"], toolFailures: 0, durationMs: 500,
    tokens: { input: 1000, cacheRead: 700, cacheWrite: 200, output: 80, reasoning: 60 } },
  { attempt: 1, helper: 1, tools: ["document_edit"], toolFailures: 1, durationMs: 650,
    tokens: { input: 3000, cacheRead: 2900, cacheWrite: 0, output: 120, reasoning: 40 } }
];

it("weights hits by input, keeps writes inside misses and avoids double-counting reasoning", () => {
  expect(summarizeRequests(requests)).toMatchObject({
    input: 4000, cacheRead: 3600, cacheWrite: 200, output: 200, reasoning: 100,
    tools: 3, failures: 1, retries: 0, reported: 2
  });
  expect(summarizeRequests([...requests,
    { attempt: 2, tools: [], toolFailures: 0, tokens: { input: 12, cacheRead: 0, cacheWrite: 0, output: 2 } },
    { attempt: 1, tools: [], toolFailures: 0 }
  ])).toMatchObject({ reported: 3, retries: 1, reasoning: undefined, output: 202 });
});

it("counts summary retries separately without adding their tokens twice", () => {
  const usage = summarizeRequests([...requests, { ...requests[0]!, summary: true, tools: [] },
    { attempt: 2, summary: true, tools: [], toolFailures: 0 }]);
  expect(usage).toMatchObject({ summaries: 2, summariesReported: 1, summaryTokens: 1080,
    input: 5000, output: 280, reported: 3, retries: 1 });
});

it("measures context against automatic compaction and lets people choose its size", async () => {
  const compact = vi.fn(async () => true);
  const fixture = createChatFixture({ compact, respond: async () => ({ content: "完成", context: { tokens: 255_000, window: 1_000_000, compactAt: 367_232, estimated: true } }) });
  const primaryModel = { ...fixture.options.primaryModel, contextWindowTokens: 1_000_000, maxOutputTokens: 32_768 };
  const controller = createAiChatController({ ...fixture.options, primaryModel });
  const root = document.createElement("div");
  document.body.append(root);
  const app = createApp({ render: () => h(Workspace, { controller, locale: "zh-CN" }) });
  app.mount(root);
  try {
    controller.setDraft("修改标题");
    await controller.submit();
    await nextTick();
    const trigger = root.querySelector<HTMLButtonElement>("[data-ai-context-trigger]")!;
    expect(trigger.textContent).toContain("上下文 ≈69%");
    trigger.click();
    const panel = await vi.waitFor(() => { const found = document.querySelector(".qk-ai-context"); expect(found).toBeTruthy(); return found!; });
    expect(panel.textContent).toContain("约 255K / 400K");
    expect(panel.textContent).toContain("到 367K 时自动压缩");
    controller.selectContextLimit(256_000);
    await nextTick();
    expect(panel.textContent).toContain("到 223K 时自动压缩");
    expect(trigger.textContent).toContain("100%");
    panel.querySelector<HTMLButtonElement>("[data-ai-compact]")!.click();
    await vi.waitFor(() => expect(compact).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ contextTokens: 256_000 })));
  } finally { app.unmount(); root.remove(); await controller.destroy(); }
});

it("offers a small model only its own limit", () => {
  const model = { id: "small", label: "Small", provider: "Local", contextWindowTokens: 32_000, capabilities: { vision: false, reasoning: false } };
  expect(contextLimitChoices(model, 32_000, 400_000, 400_000, "zh-CN")).toEqual({ choices: [{ value: "model", label: "模型上限 32K" }], value: "model" });
  expect(contextLimitChoices({ ...model, suggestedContextTokens: 256_000 }, 1_000_000, 256_000, 400_000, "en")).toEqual({ value: "256000", choices: [
    { value: "256000", label: "256K (suggested)" }, { value: "400000", label: "400K" }, { value: "model", label: "Model limit, 1M" }] });
});

it("submits a focused compact command without a chat turn and keeps the draft on decline", async () => {
  const compact = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const fixture = createChatFixture({ compact });
  const controller = createAiChatController(fixture.options);
  const root = document.createElement("div");
  document.body.append(root);
  const app = createApp({ render: () => h(Workspace, { controller, locale: "zh-CN" }) });
  app.mount(root);
  try {
    controller.setDraft("修改标题");
    await controller.submit();
    controller.setDraft("/compact 保留用户最终确认的标题");
    await nextTick();
    const button = root.querySelector<HTMLButtonElement>(".qk-chat-composer__submit button")!;
    button.click();
    await vi.waitFor(() => expect(compact).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ focus: "保留用户最终确认的标题" })));
    await vi.waitFor(() => expect(controller.getSnapshot().pending).toBe(false));
    expect(controller.getSnapshot().draft).toBe("/compact 保留用户最终确认的标题");
    button.click();
    await vi.waitFor(() => expect(controller.getSnapshot().draft).toBe(""));
    expect(fixture.options.responder.respond).toHaveBeenCalledOnce();
    expect(controller.getSnapshot().messages.at(-1)?.parts?.at(-1)?.kind).toBe("compaction");
  } finally { app.unmount(); root.remove(); await controller.destroy(); }
});

it("keeps one collapsed breakdown per answer across trace updates and excludes it from copied text", async () => {
  const fixture = createChatFixture({ respond: async request => {
    const trace: AiChatExecutionTraceEntry = { id: request.id, runId: request.id, startedAt: new Date().toISOString(),
      kind: "agent", status: "running", label: "Agent" };
    request.onTrace(trace);
    request.onTrace({ ...trace, status: "succeeded", durationMs: 2350, requests });
    return { content: "完成", context: { tokens: 3120, window: 32000 } };
  } });
  const controller = createAiChatController(fixture.options);
  const root = document.createElement("div");
  document.body.append(root);
  const app = createApp({ render: () => h(Workspace, { controller, locale: "zh-CN" }) });
  app.mount(root);
  try {
    controller.setDraft("修改标题");
    await controller.submit();
    await nextTick();
    expect(controller.getSnapshot().messages.at(-1)?.content).toBe("完成");
    expect(root.textContent).toContain("上下文 10%");
    const buttons = [...root.querySelectorAll("button")].filter(button => button.textContent?.includes("本次用量"));
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.getAttribute("aria-expanded")).toBe("false");
    expect(root.querySelector(".qk-ai-usage")).toBeNull();
    buttons[0]!.click();
    await vi.waitFor(() => expect(buttons[0]?.getAttribute("aria-expanded")).toBe("true"));
    const panel = root.querySelector(".qk-ai-usage")!;
    expect(panel.textContent).toContain("90%");
    expect(panel.textContent).toContain("4,200");
    expect(panel.textContent).toContain("3,600");
    expect(panel.textContent).toContain("400");
    expect(panel.querySelectorAll("li")).toHaveLength(2);
    expect(panel.textContent).toContain("读取技能 ×2");
    expect(panel.textContent).toContain("助手 1");
    buttons[0]!.click();
    await vi.waitFor(() => expect(buttons[0]?.getAttribute("aria-expanded")).toBe("false"));
  } finally { app.unmount(); root.remove(); await controller.destroy(); }
});

it("keeps the stopped status and distinguishes unknown usage from zero on a retried request", async () => {
  const task: AiChatExecutionTraceEntry = {
    id: "partial", runId: "partial", kind: "agent", label: "Agent", status: "cancelled", startedAt: new Date().toISOString(),
    requests: [...requests, { attempt: 2, summary: true, tools: [], toolFailures: 0 }]
  };
  const root = document.createElement("div");
  document.body.append(root);
  const app = createApp(TaskUsage, { task, locale: "en" });
  app.mount(root);
  try {
    expect(root.querySelector("[data-process-id]")?.getAttribute("data-state")).toBe("cancelled");
    root.querySelector("button")!.click();
    await vi.waitFor(() => expect(root.textContent).toContain("Usage reported for 2/3 requests"));
    expect(root.textContent).toContain("Context summary · Retry 1");
    expect(root.textContent).toContain("Usage unavailable");
    expect(root.textContent).toContain("4,200 tokens");
  } finally { app.unmount(); root.remove(); }
});
