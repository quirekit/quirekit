import type { QuireDocumentSelectionReference, QuireDocumentSelectionSource } from "@quirekit/ai-runtime";
import type { AiChatDraftSelection } from "../types";

/**
 * Keeps dismissal with the conversation while the panel unmounts. Editor focus is never changed.
 * @param source - The document's bounded selection projection.
 * @returns Selection controls independent of transcript and draft updates.
 */
export function createDraftSelection(source: QuireDocumentSelectionSource): AiChatDraftSelection & { reset(): void; destroy(): void } {
  let dismissed: QuireDocumentSelectionReference | null = null;
  const listeners = new Set<() => void>();
  let detach: (() => void) | undefined;
  let closed = false;
  /** @returns The current quote unless the user dismissed this same range and excerpt. */
  function read(): QuireDocumentSelectionReference | null {
    if (closed) return null;
    const current = source.read();
    if (dismissed && current && dismissed.from === current.from
      && dismissed.to === current.to && dismissed.excerpt === current.excerpt) return null;
    dismissed = null;
    return current;
  }
  /** Reconcile collapsed or replaced selections before notifying visible consumers. */
  function refresh(): void {
    read();
    for (const listener of listeners) listener();
  }
  return {
    read,
    dismiss() {
      const current = read();
      if (!current) return;
      dismissed = current;
      refresh();
    },
    subscribe(listener) {
      if (closed) return () => {};
      listeners.add(listener);
      detach ??= source.subscribe(refresh);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) { detach?.(); detach = undefined; }
      };
    },
    reset() {
      if (!dismissed) return;
      dismissed = null;
      refresh();
    },
    destroy() {
      closed = true;
      detach?.();
      detach = undefined;
      listeners.clear();
      dismissed = null;
    }
  };
}
