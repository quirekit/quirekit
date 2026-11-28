// @vitest-environment happy-dom
import { createApp, h, nextTick, shallowRef } from "vue";
import { expect, it } from "vitest";
import type { QuireKitChatToolState } from "@quirekit/ui";
import ProcessSteps from "./steps.vue";
import type { ProcessStep } from "./types";

/** @param id - Stable SDK operation identity. @param state - Observed tool state. @returns One read step. */
function read(id: string, state: QuireKitChatToolState): ProcessStep {
  return { id, kind: "tool", title: "Read document", state, input: id, output: "result" };
}

it("keeps inspected steps and group focus stable when concurrent reads settle out of order", async () => {
  const steps = shallowRef<ProcessStep[]>([read("inspected", "running"), read("early", "running"), read("a", "succeeded"), read("b", "succeeded")]);
  const root = document.createElement("div"); document.body.append(root);
  const app = createApp({ render: () => h(ProcessSteps, { sequence: { messageId: "answer", steps: steps.value }, locale: "en" }) });
  app.mount(root);
  /** @param id - Visible step. @returns Its keyboard disclosure. */
  const button = (id: string) => root.querySelector<HTMLButtonElement>(`[data-part-id="${id}"] button`)!;
  try {
    const individual = button("inspected");
    individual.focus(); individual.click(); await nextTick();
    const summary = root.querySelector<HTMLButtonElement>('[data-process-id="a"] button')!;
    expect(summary.textContent).toContain("2 steps completed");
    expect(button("a")).toBeNull();
    summary.focus(); summary.click(); await nextTick();
    const child = button("a"); child.focus(); child.click(); await nextTick();
    steps.value = [read("inspected", "succeeded"), read("early", "succeeded"), read("a", "succeeded"), read("b", "succeeded"),
      read("c", "succeeded"), read("attention", "failed")];
    await nextTick();
    expect(root.querySelector('[data-process-id="a"] button')).toBe(summary);
    expect(summary.textContent).toContain("3 steps completed");
    expect(button("inspected")).toBe(individual);
    expect(individual.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(child);
    expect(button("attention").closest('[data-process-id="a"]')).toBeNull();
    summary.click(); await nextTick();
    summary.click(); await nextTick();
    expect(button("a")).toBe(child);
    expect(child.getAttribute("aria-expanded")).toBe("true");
  } finally { app.unmount(); root.remove(); }
});
