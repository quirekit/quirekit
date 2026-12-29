import type { QuireEditor } from "@quirekit/core";
import type { Node } from "@quirekit/pm";
import type { QuireAiEditPreviewDecision } from "../tool-host";
import type { QuireDocumentEvent, QuireDocumentRequestReviewPort, QuireDocumentReviewFollower, QuireDocumentReviewProgress } from "./types";

/** What one followed request became. */
interface FollowedRequest {
  /** Tracked changes, counted by the product. */
  readonly tracked?: QuireDocumentReviewFollower | undefined;
  /** Approval that left the changes tracked. */
  kept?: true | undefined;
  /** State of the untracked writes. */
  direct?: QuireDocumentReviewProgress["direct"];
  /** Documents around the rejection of the untracked writes; undo and redo return to exactly these. */
  reverted?: { readonly before: Node; readonly after: Node } | undefined;
  /** Progress published last, to publish changes only. */
  published: string;
}

const none: QuireDocumentReviewProgress = Object.freeze({ waiting: 0, accepted: 0, rejected: 0, removed: 0, unknown: 0 });

/**
 * Follows what became of the changes requests made, so later requests can be told the state the document is really in.
 * @param editor - Canonical editor.
 * @param port - Product port that counts tracked changes.
 * @param emit - Fact publisher.
 * @returns Followed requests of this SDK.
 */
export function createDocumentReviewProgress(editor: QuireEditor, port: QuireDocumentRequestReviewPort | undefined, emit: (event: QuireDocumentEvent) => void) {
  const requests = new Map<string, FollowedRequest>();
  /** @param entry - Followed request. @returns Its progress. */
  const read = ({ tracked, kept, direct }: FollowedRequest): QuireDocumentReviewProgress => {
    const counts = tracked?.read() ?? none;
    return { ...counts, ...(kept && counts.waiting > 0 ? { kept } : {}), ...(direct ? { direct } : {}) };
  };
  /** @param requestId - Request whose progress may have changed. */
  const publish = (requestId: string): void => {
    const entry = requests.get(requestId);
    if (entry === undefined) return;
    const progress = read(entry);
    const key = JSON.stringify(progress);
    if (key === entry.published) return;
    entry.published = key;
    emit({ type: "review-progress", requestId, progress });
  };
  /** Undoing a rejection restores the untracked writes, and redoing it takes them back again. */
  const observe = (): void => {
    for (const [requestId, entry] of requests) {
      if (entry.reverted === undefined) continue;
      const next = editor.state.doc.eq(entry.reverted.before) ? "waiting" : editor.state.doc.eq(entry.reverted.after) ? "rejected" : entry.direct;
      if (next === entry.direct) continue;
      entry.direct = next;
      publish(requestId);
    }
  };
  /**
   * @param requestId - Request to follow.
   * @param known - Progress stored earlier.
   * @param direct - State of its untracked writes.
   * @returns Current progress, or undefined when nothing can be told.
   */
  function follow(requestId: string, known?: QuireDocumentReviewProgress, direct = known?.direct): QuireDocumentReviewProgress | undefined {
    let entry = requests.get(requestId);
    if (entry === undefined) {
      const tracked = port?.follow?.(requestId, known, () => publish(requestId));
      if (tracked === undefined && direct === undefined) return undefined;
      entry = { tracked, kept: known?.kept, direct, published: "" };
      entry.published = JSON.stringify(read(entry));
      requests.set(requestId, entry);
    }
    return read(entry);
  }
  return {
    follow,
    /**
     * Follows a request whose review just opened and publishes where it stands.
     * @param requestId - Reviewed request.
     * @param direct - Whether it also wrote without tracking.
     */
    open(requestId: string, direct: boolean): void {
      const progress = follow(requestId, undefined, direct ? "waiting" : undefined);
      if (progress !== undefined) emit({ type: "review-progress", requestId, progress });
    },
    /**
     * Applies a decision made in the review while the product counts its changes as decided.
     * @param requestId - Reviewed request.
     * @param decision - What the person decided.
     * @param apply - Changes the document.
     */
    apply(requestId: string, decision: QuireAiEditPreviewDecision | "cancelled", apply: () => void): void {
      const tracked = requests.get(requestId)?.tracked;
      if (tracked === undefined || decision === "cancelled") apply(); else tracked.decide(decision, apply);
    },
    /**
     * Records a decision made in the review, once it was applied.
     * @param requestId - Reviewed request.
     * @param decision - What the person decided.
     * @param reverted - Documents around taking back the untracked writes.
     */
    decided(requestId: string, decision: QuireAiEditPreviewDecision, reverted?: FollowedRequest["reverted"]): void {
      const entry = requests.get(requestId);
      if (entry === undefined) return;
      // Approving leaves changes tracked only while the document records everyone's edits.
      if (decision === "approved" && (entry.tracked?.read().waiting ?? 0) > 0) entry.kept = true;
      if (entry.direct !== undefined) entry.direct = decision === "approved" ? "accepted" : "rejected";
      if (reverted !== undefined && !reverted.before.eq(reverted.after)) {
        entry.reverted = reverted;
        editor.off("transaction", observe);
        editor.on("transaction", observe);
      }
      publish(requestId);
    },
    /** Stops following every request. */
    destroy(): void {
      editor.off("transaction", observe);
      for (const { tracked } of requests.values()) tracked?.stop();
      requests.clear();
    }
  };
}
