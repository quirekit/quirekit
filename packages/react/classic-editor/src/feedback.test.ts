// @vitest-environment happy-dom
import { createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { expect, it, vi } from "vitest";
import { ClassicEditorTaskFeedbackRuntime } from "@quirekit/classic-editor/shared";
import { OperationFeedback } from "./feedback";

it("queues paste warnings before errors, relocalizes and releases the feedback subscription", () => {
  const tasks = new ClassicEditorTaskFeedbackRuntime();
  const host = document.createElement("div");
  const root = createRoot(host);
  const mount = (en: boolean) => flushSync(() => root.render(createElement(StrictMode, {},
    createElement(OperationFeedback, { root: host, tasks, host: null, en }))));
  const retry = vi.fn();
  try {
    mount(false);
    flushSync(() => {
      const paste = tasks.startTask({ taskId: "paste", kind: "import", phase: "processing" });
      tasks.update(paste, { phase: "completed", label: "粘贴完成",
        diagnostics: [{ code: "omitted", retryable: false, message: "部分内容未保留" }] });
      const save = tasks.startTask({ taskId: "save", kind: "export", phase: "processing" }, { retry });
      tasks.update(save, { phase: "error", diagnostics: [{ code: "secret", retryable: true }] });
    });
    const warning = host.querySelector('[data-qk-task-feedback][data-tone="warning"]');
    expect(warning?.querySelector('[role="status"]')?.textContent).toBe("粘贴完成部分内容未保留");
    flushSync(() => warning!.querySelector<HTMLButtonElement>('button[aria-label="关闭"]')!.click());
    mount(true);
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Not completed");
    expect(host.textContent).not.toContain("secret");
    const button = host.querySelector<HTMLButtonElement>("[data-qk-task-feedback] button");
    expect(button?.textContent).toBe("Retry");
    flushSync(() => button!.click());
    expect(retry).toHaveBeenCalledOnce();
    expect(host.querySelector("[data-qk-task-feedback]")).toBeNull();
    expect(tasks.snapshot.tasks.map(t => t.taskId)).toEqual(["save"]);
  } finally {
    root.unmount();
    tasks.destroy();
  }
});
