import { onBeforeUnmount, shallowRef, watch, type Ref } from "vue";
import {
  classicEditorDocumentServiceErrorEvent,
  classicEditorDocumentServiceReportEvent,
  classicEditorDocumentServiceStartEvent,
  classicEditorDocumentServiceSuccessEvent,
  classicEditorOperationFeedbackEvent,
  type ClassicEditorDocumentServiceErrorDetail,
  type ClassicEditorDocumentServiceReportDetail,
  type ClassicEditorDocumentServiceStartDetail,
  type ClassicEditorDocumentServiceSuccessDetail,
  type ClassicEditorOperationFeedbackDetail
} from "@classic/service";
import { useClassicEditorShellContributions } from "../composables/use/shell-contributions";
import type { ClassicEditorShellModel } from "../types";
import {
  createDocumentServiceErrorFeedback,
  createDocumentServiceReportFeedback,
  createDocumentServiceSuccessFeedback
} from "./model";
import type {
  ClassicEditorDocumentServiceFeedback,
  ClassicEditorDocumentServiceFeedbackController
} from "./types";

const progressDelay = 450;
const receiptDuration = 3_200;

/**
 * Presents one result after the current file operation completes.
 * @param model - Reactive private shell model.
 * @param root - Product root emitting file and operation events.
 * @returns Reactive feedback and dismissal action.
 */
export function useClassicEditorDocumentServiceFeedback(
  model: Readonly<Ref<ClassicEditorShellModel>>,
  root: Readonly<Ref<HTMLElement | undefined>>
): ClassicEditorDocumentServiceFeedbackController {
  const { message, text } = useClassicEditorShellContributions(model);
  const feedback = shallowRef<ClassicEditorDocumentServiceFeedback | null>(null);
  let pending: ClassicEditorDocumentServiceStartDetail | null = null;
  let report: ClassicEditorDocumentServiceReportDetail | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const listeners = {
    [classicEditorDocumentServiceStartEvent]: onStart,
    [classicEditorDocumentServiceReportEvent]: onReport,
    [classicEditorDocumentServiceSuccessEvent]: onSuccess,
    [classicEditorDocumentServiceErrorEvent]: onError,
    [classicEditorOperationFeedbackEvent]: onOperationFeedback
  };
  watch(root, (current, previous) => {
    updateListeners(previous, "removeEventListener");
    reset();
    updateListeners(current, "addEventListener");
  }, { immediate: true });
  onBeforeUnmount(() => {
    updateListeners(root.value, "removeEventListener");
    reset();
  });

  /** @param event - Start emitted after a file is chosen or export is requested. */
  function onStart(event: Event): void {
    const detail = readDetail<ClassicEditorDocumentServiceStartDetail>(event);
    if (detail === undefined) return;
    reset();
    pending = detail;
    const { operation, service, label } = detail.contribution;
    timer = setTimeout(() => {
      timer = undefined;
      feedback.value = {
        operation, serviceId: service, tone: "progress",
        title: message(operation === "export" ? "exportingDocumentFormat" : "importingDocumentFormat", { format: text(label) }),
        summary: detail.fileName, items: [], issues: []
      };
    }, progressDelay);
  }

  /** @param event - Conversion report emitted before the menu action settles, or by a host import. */
  function onReport(event: Event): void {
    const detail = readDetail<ClassicEditorDocumentServiceReportDetail>(event);
    if (detail === undefined) return;
    if (pending !== null) {
      if (isPending(detail.operation, detail.serviceId, detail.fileName)) report = detail;
      return;
    }
    if (detail.warnings.length === 0 && detail.diagnostics.length === 0) return;
    showReport(detail);
  }

  /** @param event - Accepted import or dispatched download. */
  function onSuccess(event: Event): void {
    const detail = readDetail<ClassicEditorDocumentServiceSuccessDetail>(event);
    if (detail === undefined) return;
    const { operation, service } = detail.contribution;
    if (pending !== null && !isPending(operation, service, detail.fileName)) return;
    const current = feedback.value;
    if (pending === null && current?.operation === operation && current.serviceId === service
      && current.summary === detail.fileName && current.issues.length > 0) return;
    const acceptedReport = report;
    pending = null;
    report = null;
    if (acceptedReport !== null) {
      // The product can rename the format service's export artifact before downloading it.
      showReport({ ...acceptedReport, fileName: detail.fileName }, operation === "export");
      return;
    }
    publish(createDocumentServiceSuccessFeedback(operation, service, detail.fileName, message, operation === "export"), receiptDuration);
  }

  /** @param event - Failed or cancelled file operation. */
  function onError(event: Event): void {
    const detail = readDetail<ClassicEditorDocumentServiceErrorDetail>(event);
    if (detail === undefined) return;
    const { operation, service, label } = detail.contribution;
    if (pending !== null && !isPending(operation, service, detail.fileName)) return;
    reset();
    if (detail.error.name === "AbortError") return;
    publish(createDocumentServiceErrorFeedback(detail, message, text(label)));
  }

  /** @param event - Localized outcome from another product operation. */
  function onOperationFeedback(event: Event): void {
    const detail = readDetail<ClassicEditorOperationFeedbackDetail>(event);
    if (detail === undefined || pending !== null) return;
    // Incidental confirmations should not replace a file result the user can act on.
    if (feedback.value?.operation && feedback.value.tone !== "success"
      && detail.tone !== "error" && detail.tone !== "warning") return;
    const transient = detail.tone === "success" || detail.tone === "info";
    publish({
      tone: detail.tone, title: detail.title, summary: detail.summary,
      description: detail.description, items: detail.items ?? [], issues: []
    }, detail.autoDismissMs ?? (transient ? receiptDuration : undefined));
  }

  /**
   * @param operation - Direction of an arriving event.
   * @param service - Service that emitted it.
   * @param fileName - Artifact identity, if the event knows it.
   * @returns Whether the event belongs to the selected file operation.
   */
  function isPending(operation: "import" | "export", service: string, fileName?: string): boolean {
    return pending?.contribution.operation === operation && pending.contribution.service === service
      && (fileName === undefined || pending.fileName === undefined || pending.fileName === fileName);
  }

  /** @param detail - Accepted conversion report. @param downloaded - Whether the download was dispatched. */
  function showReport(detail: ClassicEditorDocumentServiceReportDetail, downloaded = false): void {
    const result = createDocumentServiceReportFeedback(detail, message, downloaded);
    if (detail.operation === "export" && !downloaded && result.tone === "success") return;
    publish(result, result.tone === "success" ? receiptDuration : undefined);
  }

  /** @param result - Current outcome. @param duration - Timeout for a routine confirmation. */
  function publish(result: ClassicEditorDocumentServiceFeedback, duration?: number): void {
    dismiss();
    feedback.value = result;
    if (duration !== undefined && Number.isFinite(duration) && duration > 0) {
      timer = setTimeout(dismiss, duration);
    }
  }

  /** Clears the visible result and any pending presentation timer. */
  function dismiss(): void {
    clearTimeout(timer);
    timer = undefined;
    feedback.value = null;
  }

  /** Releases all state associated with the previous document operation. */
  function reset(): void {
    dismiss();
    pending = null;
    report = null;
  }

  /** @param element - Scoped editor root. @param method - Listener mutation. */
  function updateListeners(element: HTMLElement | undefined, method: "addEventListener" | "removeEventListener"): void {
    for (const [name, handler] of Object.entries(listeners)) element?.[method](name, handler);
  }

  return { feedback, dismiss };
}

/** @param event - Scoped DOM event. @returns The typed payload for a custom event. */
function readDetail<T>(event: Event): T | undefined {
  return event instanceof CustomEvent ? (event.detail ?? undefined) as T | undefined : undefined;
}
