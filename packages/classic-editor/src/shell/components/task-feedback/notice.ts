import type { ClassicEditorLocale, ClassicEditorTaskFeedbackController, ClassicEditorTaskRecord } from "../../../types";
import { taskMessage } from "./localization";
import { resolveTaskLabel, resolveTaskStatus } from "./presenter";

/** @param task - Task snapshot entry. @returns Whether this task needs an explicit acknowledgement. */
function actionable(task: ClassicEditorTaskRecord): boolean {
  return !task.toastDismissed && (task.phase === "error" || (task.phase === "completed" && task.diagnostics.length > 0));
}

/**
 * @param controller - Task owner for the current document.
 * @param task - Oldest pending warning or error.
 * @param locale - Current product language.
 * @returns Localized, redacted content and actions scoped to this attempt.
 */
export function projectClassicTaskNotice(controller: ClassicEditorTaskFeedbackController, task: ClassicEditorTaskRecord, locale: ClassicEditorLocale) {
  /** @returns Whether a delayed click still belongs to this task attempt. */
  function current(): boolean {
    const next = controller.snapshot.tasks.find(item => item.taskId === task.taskId);
    return next?.generation === task.generation && next.attempt === task.attempt && actionable(next);
  }
  const warning = task.phase === "completed";
  return {
    generation: task.generation,
    tone: warning ? "warning" : "error",
    icon: warning ? "triangleAlert" : "circleX",
    role: warning ? "status" : "alert",
    label: resolveTaskLabel(task, locale),
    status: warning ? undefined : resolveTaskStatus(task, locale),
    description: task.diagnostics.find(item => item.message)?.message,
    retryLabel: taskMessage(locale, "retry"),
    closeLabel: taskMessage(locale, "close"),
    retry: task.canRetry ? () => { if (current()) controller.requestRetry(task.taskId); } : undefined,
    dismiss: () => { if (current()) controller.dismissToast(task.taskId); }
  } as const;
}

/**
 * Show one actionable notice at a time. Successful tasks without diagnostics have
 * no user-facing receipt and can be released as soon as the controller publishes them.
 *
 * @param controller - Owner of the document tasks.
 * @param locale - Current product language.
 * @param publish - Replace the native shell's visible notice, or clear it.
 * @returns Subscription cleanup for the native component lifecycle.
 */
export function observeClassicTaskNotice(
  controller: ClassicEditorTaskFeedbackController,
  locale: ClassicEditorLocale,
  publish: (notice: ReturnType<typeof projectClassicTaskNotice> | undefined) => void
): () => void {
  let previous: ClassicEditorTaskRecord | null | undefined = null;
  let releasing = false;
  return controller.subscribe(({ tasks }) => {
    // Dismissal publishes synchronously. Process one batch, then read the final queue.
    if (releasing) return;
    releasing = true;
    try {
      for (const task of tasks) {
        if (task.phase === "inserted" || task.phase === "cancelled"
          || (task.phase === "completed" && !task.diagnostics.length)) controller.dismissToast(task.taskId);
      }
    } finally {
      releasing = false;
    }
    const task = controller.snapshot.tasks.find(actionable);
    if (task === previous) return;
    previous = task;
    publish(task && projectClassicTaskNotice(controller, task, locale));
  });
}
