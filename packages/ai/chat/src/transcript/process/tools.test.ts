import { expect, it, vi } from "vitest";
import { createAiChatController } from "../../session/controller";
import { createChatFixture } from "../../session/fixture.test-support";
import { requestLabel } from "../../session/usage/label";
import { projectChatMessages } from "../projection";
import { chatProcessView } from "./summary";
import type { ProcessSequence } from "./types";

const tools = {
  find_contract: { label: { "zh-CN": "查询合同", en: "Search contracts" }, running: { "zh-CN": "正在合同库里查找", en: "Searching contracts" }, icon: "search" },
  draw: { label: "画插图" }
};

it("shows the application's own tools by name, icon and progress", async () => {
  let release!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  const fixture = createChatFixture({ respond: async request => {
    const shared = { runId: request.id, kind: "tool-call" as const, startedAt: new Date().toISOString() };
    for (const id of ["1", "2"]) request.onTrace({ ...shared, id, toolName: "find_contract", label: "find_contract", status: "succeeded" });
    request.onTrace({ ...shared, id: "3", toolName: "draw", label: "draw", status: "running", progress: { done: 1, total: 3 } });
    await waiting;
    request.onTrace({ ...shared, id: "3", toolName: "draw", label: "draw", status: "succeeded" });
    return { content: "Done" };
  } });
  const controller = createAiChatController({ ...fixture.options, tools });
  /** @param locale - Product language. @returns The steps of the answer. */
  const steps = (locale: "zh-CN" | "en") => projectChatMessages(controller.getSnapshot(), locale, { tools })[1]!.parts!
    .find(part => part.kind === "custom" && part.name === "process-steps")! as unknown as { data: ProcessSequence };
  controller.setDraft("Find it");
  const sent = controller.submit();
  await vi.waitFor(() => { expect(steps("zh-CN").data.steps).toHaveLength(3); });

  const running = steps("zh-CN").data;
  expect(running.steps.map(step => step.part)).toMatchObject([{ title: "查询合同", icon: "search" }, { title: "查询合同" }, { title: "画插图", stateLabel: "已处理 1/3" }]);
  expect(chatProcessView(running, "zh-CN").title).toBe("正在画插图 1/3");
  release();
  await sent;
  expect(chatProcessView(steps("zh-CN").data, "zh-CN").title).toBe("查询合同 2 次，画插图 1 次");
  expect(chatProcessView(steps("en").data, "en").title).toBe("Search contracts ×2, 画插图");
  expect(requestLabel({ tools: ["find_contract", "document_read"], attempt: 1 } as never, true, tools)).toBe("查询合同 · 读取文档");
  await controller.destroy();
});

it("shows what a host tool says while there is nothing to count", async () => {
  const fixture = createChatFixture();
  fixture.options.responder.respond = async request => {
    for (const toolName of ["draw", "document_read"]) {
      fixture.emit({ type: "operation", operation: { id: toolName, documentId: "fixture", toolName, status: "running", committed: false, receipts: [] } });
      fixture.emit({ type: "progress", operationId: toolName, progress: { summary: "Mixing colours" } });
    }
    return new Promise((_, reject) => { request.signal.addEventListener("abort", () => { reject(new Error("Stopped")); }); });
  };
  const controller = createAiChatController({ ...fixture.options, tools });
  controller.setDraft("Draw");
  void controller.submit();
  await vi.waitFor(() => { expect(controller.getSnapshot().documentEvents).toHaveLength(4); });
  const part = projectChatMessages(controller.getSnapshot(), "en", { tools })[1]!.parts!.find(item => item.kind === "custom")!;
  const [draw, read] = ((part as { data?: unknown }).data as ProcessSequence).steps.map(step => step.part);
  expect(draw).toMatchObject({ title: "画插图", stateLabel: "Mixing colours" });
  expect(read).not.toHaveProperty("stateLabel");
  await controller.destroy();
});

it("keeps what a finished host step dealt with beside its name", async () => {
  const fixture = createChatFixture({ respond: async request => {
    const shared = { runId: request.id, kind: "tool-call" as const, status: "succeeded" as const, startedAt: new Date().toISOString() };
    for (const [id, summary] of [["1", "合同.docx"], ["2", "报价.xlsx"]] as const) request.onTrace({ ...shared, id, toolName: "find_contract", label: "find_contract", progress: { summary } });
    request.onTrace({ ...shared, id: "3", toolName: "draw", label: "draw" });
    return { content: "Done" };
  } });
  const controller = createAiChatController({ ...fixture.options, tools });
  controller.setDraft("Find it");
  await controller.submit();
  const part = projectChatMessages(controller.getSnapshot(), "zh-CN", { tools })[1]!.parts!.find(item => item.kind === "custom")!;
  const [first, second, last] = ((part as { data?: unknown }).data as ProcessSequence).steps.map(step => step.part);
  expect([first, second]).toMatchObject([{ title: "查询合同", stateLabel: "合同.docx" }, { title: "查询合同", stateLabel: "报价.xlsx" }]);
  expect(last).not.toHaveProperty("stateLabel");
  await controller.destroy();
});

it("shows only the explanation the application wrote for people", async () => {
  const fixture = createChatFixture({ respond: vi.fn()
    .mockRejectedValueOnce(Object.assign(new Error("private body"), { code: "rate-limited", userMessage: " 本月额度已用完，请联系管理员。 " }))
    .mockRejectedValueOnce(Object.assign(new Error("private body"), { userMessage: 42 })) });
  const controller = createAiChatController(fixture.options);
  for (const text of ["First", "Second"]) { controller.setDraft(text); await controller.submit(); }
  const messages = projectChatMessages(controller.getSnapshot(), "zh-CN", { switchModel: true });
  expect(messages[1]).toMatchObject({ state: "error", statusText: "本月额度已用完，请联系管理员。" });
  expect(messages[1]!.actions?.map(action => action.id)).toContain("retry-other-model");
  expect(messages[3]!.statusText).toContain("本轮未完成");
  expect(JSON.stringify(messages)).not.toContain("private");
  await controller.destroy();
});
