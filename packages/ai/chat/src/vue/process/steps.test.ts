// @vitest-environment happy-dom
import { createApp, h, nextTick, shallowRef } from "vue";
import { expect, it, vi } from "vitest";
import type { QuireKitChatToolState } from "@quirekit/ui";
import ProcessSteps from "./steps.vue";
import { processSummary } from "../../transcript/process/summary";
import type { ProcessActivity, ProcessStep } from "../../transcript/process/types";

/**
 * @param id - Stable operation identity.
 * @param state - Observed tool state.
 * @param activity - Kind of work.
 * @param time - Start and end in milliseconds.
 * @returns One step.
 */
function step(id: string, state: QuireKitChatToolState, activity: ProcessActivity = "read", time?: readonly [number, number]): ProcessStep {
  return { part: { id, kind: "tool", title: id, state, input: id, output: "result" }, activity, current: "Reading the document", attention: state === "failed",
    startedAt: time?.[0], endedAt: time?.[1] };
}

it("keeps one line and its focus while concurrent steps settle, and shows failures beside it", async () => {
  const steps = shallowRef<ProcessStep[]>([step("a", "running"), step("b", "running")]);
  const root = document.createElement("div"); document.body.append(root);
  const app = createApp({ render: () => h(ProcessSteps, { sequence: { messageId: "answer", steps: steps.value }, locale: "en" }) });
  app.mount(root);
  try {
    const line = root.querySelector<HTMLButtonElement>("button")!;
    expect(line.textContent).toContain("Reading the document");
    line.focus(); line.click(); await nextTick();
    await vi.waitFor(() => expect(root.querySelector('[data-part-id="a"]')).toBeTruthy());
    steps.value = [step("a", "running"), step("b", "succeeded"), step("c", "failed")];
    await nextTick();
    expect(line.textContent).toContain("Reading the document");
    steps.value = [step("a", "succeeded"), step("b", "succeeded"), step("c", "failed"), step("d", "succeeded", "edit")];
    await nextTick();
    expect(root.querySelector("button")).toBe(line);
    expect(document.activeElement).toBe(line);
    expect(line.textContent).toContain("2 reads, 1 edit");
    expect(root.querySelector('[data-part-id="c"]')!.closest(".qk-ai-work")).toBeNull();
    expect(root.querySelector('[data-part-id="d"]')!.closest(".qk-ai-work")).toBeTruthy();
  } finally { app.unmount(); root.remove(); }
});

it("measures from the first start to the last end instead of adding parallel steps", () => {
  const root = document.createElement("div");
  const app = createApp(ProcessSteps, { locale: "zh-CN", sequence: { messageId: "answer", steps: [
    step("a", "succeeded", "read", [1_000, 9_000]), step("b", "succeeded", "read", [2_000, 13_000])
  ] } });
  app.mount(root);
  try { expect(root.querySelector("[data-ai-process]")?.textContent).toBe("读取 2 次12 秒"); } finally { app.unmount(); }
});

it("names thinking only when nothing else happened", () => {
  const thought: ProcessStep = { part: { id: "t", kind: "reasoning", text: "…", state: "complete" }, activity: "think", current: "正在思考", attention: false };
  expect(processSummary([thought], "zh-CN")).toBe("思考");
  expect(processSummary([thought, step("a", "succeeded"), thought, step("b", "succeeded", "edit")], "zh-CN")).toBe("读取 1 次，修改 1 次");
});
