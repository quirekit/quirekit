// @vitest-environment happy-dom

import { nextTick } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MountedTaskFeedbackFixture } from "./mount-fixture";
import { mountTaskFeedbackFixture } from "./mount-fixture";

const fixtures: MountedTaskFeedbackFixture[] = [];

afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.destroy();
  document.body.replaceChildren();
});

describe("Classic task feedback mount", () => {
  it("keeps normal creation and insertion lifecycle silent", async () => {
    const fixture = await mountFixture();
    const handle = fixture.instance.tasks.startCreation({
      taskId: "image-create",
      creationKind: "image",
      phase: "ready"
    });
    fixture.instance.tasks.update(handle, {
      phase: "uploading",
      progress: { completed: 5, total: 10, unit: "items" },
      canCancel: true
    });
    await nextTick();

    expect(fixture.host.querySelector("[data-qk-task-feedback]")).toBeNull();
    expect(fixture.instance.tasks.update(handle, { phase: "inserted" })).toBe(true);
    await nextTick();
    expect(fixture.host.querySelector("[data-qk-task-feedback]")).toBeNull();
    expect(fixture.instance.tasks.snapshot.tasks).toHaveLength(0);
  });

  it("projects retryable errors through the inline with localized recovery", async () => {
    const fixture = await mountFixture({ locale: "en", backend: "svg" });
    const retry = vi.fn();
    const handle = fixture.instance.tasks.startTask({
      taskId: "import-error",
      kind: "import",
      phase: "processing",
      label: "Quarterly import"
    }, { retry });
    fixture.instance.tasks.update(handle, {
      phase: "error",
      diagnostics: [{ code: "IMPORT_FAILED", retryable: true }]
    });

    await vi.waitFor(() => {
      const notice = fixture.host.querySelector<HTMLElement>("[data-qk-task-feedback]");
      expect(notice?.textContent).toContain("Quarterly import");
      expect(notice?.textContent).toContain("Not completed");
      expect(notice?.textContent).not.toContain("IMPORT_FAILED");
    });
    const notice = fixture.host.querySelector<HTMLElement>("[data-qk-task-feedback]");
    clickButton(notice, "Retry");
    expect(retry).toHaveBeenCalledOnce();
    expect(fixture.instance.tasks.snapshot.tasks[0]?.attempt).toBe(1);
  });

  it("shows a task completed with diagnostics as a warning until it is closed", async () => {
    const fixture = await mountFixture();
    const handle = fixture.instance.tasks.startTask({ taskId: "paste", kind: "import", phase: "processing", label: "粘贴" });
    fixture.instance.tasks.update(handle, {
      phase: "completed",
      label: "粘贴完成，部分内容未保留",
      diagnostics: [{ code: "clipboard-paste-omitted", retryable: false, message: "有 1 项未能粘贴。" }]
    });

    await vi.waitFor(() => {
      const notice = fixture.host.querySelector<HTMLElement>("[data-qk-task-feedback]");
      expect(notice?.getAttribute("data-tone")).toBe("warning");
      expect(notice?.textContent).toContain("粘贴完成，部分内容未保留");
      expect(notice?.textContent).toContain("有 1 项未能粘贴。");
      expect(notice?.textContent).not.toContain("未完成");
    });
    fixture.host.querySelector<HTMLButtonElement>('[data-qk-task-feedback] button[aria-label="关闭"]')?.click();
    await nextTick();
    expect(fixture.host.querySelector("[data-qk-task-feedback]")).toBeNull();
    expect(fixture.instance.tasks.snapshot.tasks).toHaveLength(0);
  });

  it("isolates unresolved tasks across two editor roots", async () => {
    const first = await mountFixture();
    const second = await mountFixture({ locale: "en", backend: "svg" });
    const firstHandle = first.instance.tasks.startTask({
      taskId: "same",
      kind: "export",
      phase: "processing"
    });
    const secondHandle = second.instance.tasks.startTask({
      taskId: "same",
      kind: "import",
      phase: "processing"
    });
    first.instance.tasks.update(firstHandle, {
      phase: "error",
      diagnostics: [{ code: "EXPORT_FAILED", retryable: false }]
    });
    second.instance.tasks.update(secondHandle, {
      phase: "error",
      diagnostics: [{ code: "IMPORT_FAILED", retryable: false }]
    });

    await vi.waitFor(() => {
      expect(first.host.querySelector("[data-qk-task-feedback]")?.textContent).toContain("导出");
      expect(second.host.querySelector("[data-qk-task-feedback]")?.textContent).toContain("Import");
    });
    expect(first.host.textContent).not.toContain("IMPORT_FAILED");
    expect(second.host.textContent).not.toContain("EXPORT_FAILED");
  });

  it("reveals the next unresolved task after closing one notice", async () => {
    const fixture = await mountFixture();
    for (const label of ["First upload", "Second upload"]) {
      const handle = fixture.instance.tasks.startTask({ taskId: label, kind: "upload", phase: "processing", label });
      fixture.instance.tasks.update(handle, { phase: "error" });
    }
    await nextTick();
    const notice = fixture.host.querySelector("[data-qk-task-feedback]");
    expect(notice?.textContent).toContain("First upload");
    expect(fixture.host.querySelectorAll("[data-qk-task-feedback]")).toHaveLength(1);
    notice?.querySelector<HTMLButtonElement>('button[aria-label="关闭"]')?.click();
    await nextTick();
    expect(fixture.host.querySelector("[data-qk-task-feedback]")?.textContent).toContain("Second upload");
  });
});

/**
 * Mounts and tracks one task feedback fixture.
 *
 * @param options - Optional locale and backend facts.
 * @returns Mounted fixture.
 */
async function mountFixture(
  options: Parameters<typeof mountTaskFeedbackFixture>[0] = {}
): Promise<MountedTaskFeedbackFixture> {
  const fixture = await mountTaskFeedbackFixture(options);
  fixtures.push(fixture);
  return fixture;
}

/**
 * Activates one button by accessible text inside a surface.
 *
 * @param surface - Surface containing the action.
 * @param label - Exact visible button text.
 */
function clickButton(surface: HTMLElement | null | undefined, label: string): void {
  const button = [...(surface?.querySelectorAll<HTMLButtonElement>("button") ?? [])]
    .find((candidate) => candidate.textContent?.trim() === label);
  expect(button, `button ${label}`).toBeDefined();
  button?.click();
}
