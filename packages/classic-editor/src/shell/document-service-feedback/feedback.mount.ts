import { nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  classicEditorDocumentServiceErrorEvent,
  classicEditorDocumentServiceReportEvent,
  classicEditorDocumentServiceStartEvent,
  classicEditorDocumentServiceSuccessEvent,
  classicEditorOperationFeedbackEvent,
  type ClassicEditorDocumentServiceReportDetail
} from "@classic/service";
import { mountTaskFeedbackFixture } from "../components/task-feedback/mount-fixture";

const fixtures: Awaited<ReturnType<typeof mountTaskFeedbackFixture>>[] = [];
const contribution = {
  kind: "document-service", id: "docx.import", menuId: "import", menuLabel: "导入",
  label: "Word 文档", service: "docx", operation: "import"
} as const;
const fileName = "document.docx";
const operation = { contribution, fileName };
const report: ClassicEditorDocumentServiceReportDetail = {
  operation: "import", serviceId: "docx", fileName, warnings: [],
  diagnostics: [{
    code: "drawing-identity-remapped", severity: "info", disposition: "approximated",
    message: "Assigned an independent identity."
  }]
};
const seriousReport: ClassicEditorDocumentServiceReportDetail = {
  ...report,
  diagnostics: [{ code: "source-unavailable", severity: "error", disposition: "rejected", message: "Source unavailable." }]
};
const noticeSelector = ".qk-classic-editor__document-service-feedback";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.destroy();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** @returns A mounted feedback surface and its public event root. */
async function mount() {
  const fixture = await mountTaskFeedbackFixture();
  fixtures.push(fixture);
  return { ...fixture, root: fixture.host.parentElement! };
}

describe("document report severity and lifetime", () => {
  it("avoids flashing progress and clears quiet confirmations", async () => {
    const { root, host } = await mount();
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceStartEvent, { detail: operation }));
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceReportEvent, { detail: report }));
    await vi.advanceTimersByTimeAsync(449);
    expect(host.querySelector(noticeSelector)).toBeNull();

    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceSuccessEvent, { detail: operation }));
    await nextTick();
    expect(host.querySelector(noticeSelector)?.getAttribute("data-tone")).toBe("success");
    expect(host.querySelector("strong")?.textContent).toBe("导入完成");
    expect(host.textContent).not.toContain("drawing-identity-remapped");
    expect(host.querySelector("button")).toBeNull();
    await vi.advanceTimersByTimeAsync(3_200);
    expect(host.querySelector(noticeSelector)).toBeNull();
  });

  it("waits for acceptance before presenting structural loss in a slow import", async () => {
    const { root, host } = await mount();
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceStartEvent, { detail: operation }));
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceReportEvent, { detail: seriousReport }));
    await vi.advanceTimersByTimeAsync(450);
    expect(host.querySelector(noticeSelector)?.getAttribute("data-tone")).toBe("progress");

    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceSuccessEvent, { detail: operation }));
    await vi.advanceTimersByTimeAsync(4_000);
    const notice = host.querySelector(noticeSelector);
    expect(notice?.getAttribute("data-tone")).toBe("warning");
    expect(notice?.textContent).toContain("部分内容未能完整保留");
    expect(notice?.textContent).toContain("查看结果");
    expect(notice?.textContent).not.toContain("source-unavailable");
  });

  it("ignores stale file reports and clears progress on cancellation", async () => {
    const { root, host } = await mount();
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceStartEvent, { detail: operation }));
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceReportEvent, {
      detail: { ...seriousReport, fileName: "previous.docx" }
    }));
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceSuccessEvent, { detail: operation }));
    await nextTick();
    expect(host.querySelector(noticeSelector)?.getAttribute("data-tone")).toBe("success");

    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceStartEvent, { detail: operation }));
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceErrorEvent, {
      detail: { ...operation, error: Object.assign(new Error("Cancelled"), { name: "AbortError" }) }
    }));
    await vi.advanceTimersByTimeAsync(450);
    expect(host.querySelector(noticeSelector)).toBeNull();
  });

  it("keeps an important host result when a routine product operation completes", async () => {
    const { root, host } = await mount();
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceReportEvent, { detail: seriousReport }));
    root.dispatchEvent(new CustomEvent(classicEditorOperationFeedbackEvent, {
      detail: { tone: "success", title: "图片已替换" }
    }));
    await nextTick();
    expect(host.querySelector(noticeSelector)?.getAttribute("data-tone")).toBe("warning");
    host.querySelector<HTMLButtonElement>('[aria-label="关闭"]')!.click();
    await nextTick();
    expect(host.querySelector(noticeSelector)).toBeNull();
  });

  it("keeps an export report when the downloadable file is renamed", async () => {
    const { root, host } = await mount();
    const exportContribution = { ...contribution, id: "docx.export", operation: "export" };
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceStartEvent, {
      detail: { contribution: exportContribution }
    }));
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceReportEvent, {
      detail: { ...report, operation: "export", warnings: [{ code: "font", message: "Fallback font.", impact: "appearance" }] }
    }));
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceSuccessEvent, {
      detail: { contribution: exportContribution, fileName: "renamed.docx" }
    }));
    await nextTick();
    const notice = host.querySelector(noticeSelector);
    expect(notice?.getAttribute("data-tone")).toBe("info");
    expect(notice?.textContent).toContain("部分样式显示有差异");
    expect(notice?.textContent).toContain("renamed.docx");
  });

  it("clears the receipt timer when the component unmounts", async () => {
    const { root } = await mount();
    const schedule = vi.spyOn(globalThis, "setTimeout");
    const cancel = vi.spyOn(globalThis, "clearTimeout");
    root.dispatchEvent(new CustomEvent(classicEditorDocumentServiceReportEvent, { detail: report }));
    const index = schedule.mock.calls.findIndex(([, delay]) => delay === 3_200);
    expect(index).toBeGreaterThanOrEqual(0);
    const timer = schedule.mock.results[index]!.value;
    fixtures.pop()!.destroy();
    expect(cancel).toHaveBeenCalledWith(timer);
  });
});
