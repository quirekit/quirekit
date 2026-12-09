import { copyDocumentJson } from "./json";
import type { QuireDocumentEvent, QuireDocumentPreview } from "./types";
import type { QuireAiEditPreviewDecision } from "../tool-host";

/**
 * Waits for approval of a detached edit and reports the native commit outcome.
 * @param emit - Publishes detached SDK events.
 * @returns Shared review lifecycle for a pre-commit candidate.
 */
export function createDocumentApproval(emit: (event: QuireDocumentEvent) => void) {
  const pending = new Map<string, (decision: QuireAiEditPreviewDecision | "cancelled") => void>();
  return {
    /**
     * @param candidate - Exact proposed change.
     * @param signal - Operation cancellation.
     * @param apply - Native validation, commit and receipt after approval.
     * @returns The committed result, or undefined if the user declined.
     */
    async request<Result>(candidate: QuireDocumentPreview, signal: AbortSignal, apply: () => Result | Promise<Result>): Promise<Result | undefined> {
      signal.throwIfAborted();
      const preview = copyDocumentJson(candidate);
      const decision = await new Promise<QuireAiEditPreviewDecision>((resolve, reject) => {
        /** @param decision - Action that releases the wait for a review. */
        function settle(decision: QuireAiEditPreviewDecision | "cancelled"): void {
          if (!pending.delete(preview.id)) return;
          signal.removeEventListener("abort", abort);
          if (decision !== "approved") emit({ type: "preview-settled", previewId: preview.id, decision });
          if (decision === "cancelled") reject(signal.reason ?? new DOMException("Cancelled", "AbortError"));
          else resolve(decision);
        }
        /** Discards the candidate without writing anything. */
        function abort(): void { settle("cancelled"); }
        pending.set(preview.id, settle);
        signal.addEventListener("abort", abort, { once: true });
        emit({ type: "preview", preview });
      });
      if (decision === "rejected") return undefined;

      // A click authorizes this exact candidate. Only the native commit can settle it as approved.
      let applied = false;
      try {
        signal.throwIfAborted();
        const result = await apply();
        applied = true;
        return result;
      } finally {
        emit({ type: "preview-settled", previewId: preview.id, decision: applied ? "approved" : "cancelled" });
      }
    },
    /** @param id - Pending candidate. @param decision - Explicit user action. @returns Whether it was accepted. */
    decide(id: string, decision: QuireAiEditPreviewDecision): boolean {
      if (decision !== "approved" && decision !== "rejected") return false;
      const settle = pending.get(id);
      settle?.(decision);
      return settle !== undefined;
    },
    /** @returns Whether there is outstanding review. */
    present(): boolean { return false; },
    /** Settles all abandoned candidates. */
    destroy(): void { for (const settle of pending.values()) settle("cancelled"); }
  };
}
