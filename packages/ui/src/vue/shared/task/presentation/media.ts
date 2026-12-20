import { subscribeTaskViewport } from "../../../../components/task/media";
import { shallowRef } from "vue";
import type { QuireKitResolvedTaskPresentation } from "../../../../components/task/types";
import type { TaskPresentationMedia } from "./types";

/**
 * Acquires layout media from the trigger's window, never the ambient global window.
 * @param owner - Document whose layout viewport chooses the next task shell.
 * @returns A shared subscription lease, or undefined without a browsing context.
 */
export function subscribeTaskPresentationMedia(owner: Document): TaskPresentationMedia | undefined {
  const value = shallowRef<QuireKitResolvedTaskPresentation>("desktop");
  const lease = subscribeTaskViewport(owner, next => { value.value = next; });
  return lease && { value, ...lease };
}

/**
 * Finds the original event's document without realm-specific instanceof checks.
 * @param event - Trigger event, possibly originating inside another document.
 * @returns Its browsing document when one is available.
 */
export function getTaskEventDocument(event: Event): Document | undefined {
  for (const target of [event.target, event.currentTarget]) {
    if (!target) continue;
    if ("ownerDocument" in target) return (target as Node).ownerDocument ?? undefined;
    if ("nodeType" in target && target.nodeType === 9) return target as Document;
    if ("document" in target) return (target as Window).document;
  }
  return "view" in event ? (event as UIEvent).view?.document : undefined;
}
