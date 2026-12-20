import type { QuireDocumentPreview } from "../../document-sdk/types";
import type { QuireDocumentSdkEnginePorts } from "../../document-sdk/shell";
import type { QuireAiEditPreviewDecision } from "../../tool-host";

/**
 * @param emit - Detached SDK event feed.
 * @returns Workbook candidate reviews using the common approval interface.
 */
export function createWorkbookReviews(emit: QuireDocumentSdkEnginePorts["emit"]) {
  const pending = new Map<string, (decision: QuireAiEditPreviewDecision | "cancelled") => void>();
  return {
    /**
     * @param preview - Detached before and after state.
     * @param signal - Invocation cancellation.
     * @param assertCurrent - Revalidate the proposed records before displaying an approval.
     * @returns Explicit approval outcome.
     */
    wait(preview: QuireDocumentPreview, signal: AbortSignal, assertCurrent: () => void): Promise<QuireAiEditPreviewDecision> {
      signal.throwIfAborted();
      return new Promise((resolve, reject) => {
        /** Detaches the pending preview when its invocation is cancelled. */
        const abort = () => { pending.get(preview.id)?.("cancelled"); };
        /** @param decision - Explicit user decision or a cancelled preview. */
        const finish = (decision: QuireAiEditPreviewDecision | "cancelled") => {
          pending.delete(preview.id);
          signal.removeEventListener("abort", abort);
          if (decision === "approved") {
            try { assertCurrent(); }
            catch (error) {
              emit({ type: "preview-settled", previewId: preview.id, decision: "cancelled" });
              reject(error);
              return;
            }
          }
          if (decision === "cancelled") reject(signal.reason ?? new DOMException("Workbook review cancelled.", "AbortError"));
          else resolve(decision);
          emit({ type: "preview-settled", previewId: preview.id, decision });
        };
        pending.set(preview.id, finish);
        signal.addEventListener("abort", abort, { once: true });
        emit({ type: "preview", preview });
      });
    },
    /** @param id - Preview ID. @param decision - User decision. @returns Whether a preview was pending. */
    decide(id: string, decision: QuireAiEditPreviewDecision): boolean {
      const settle = pending.get(id);
      if (!settle || decision !== "approved" && decision !== "rejected") return false;
      settle(decision);
      return true;
    },
    /** A workbook review already appears at the boundary of its atomic document_edit call. @returns No additional review. */
    present(): false { return false; },
    /** Releases pending, unsettled reviews when the SDK is destroyed. */
    destroy(): void {
      for (const settle of [...pending.values()]) settle("cancelled");
    }
  };
}
