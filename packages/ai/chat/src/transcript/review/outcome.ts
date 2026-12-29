import type { ReviewOutcome, ReviewOutcomeKind } from "./types";
import type { QuireDocumentReviewProgress } from "@quirekit/ai-runtime";
import type { AiChatReview, AiChatSnapshot, AiChatWorkspaceOptions } from "../../types";

/** Chinese and English wording per outcome. */
const wording: Readonly<Record<ReviewOutcomeKind, Readonly<Record<"zh-CN" | "en", readonly [label: string, reason: string]>>>> = {
  stale: {
    "zh-CN": ["未写入", "批准前文档又有改动，为避免覆盖新内容，这次修改没有写入。"],
    en: ["Not applied", "The document changed before approval, so this edit was left out to keep the newer content."]
  },
  stopped: {
    "zh-CN": ["未写入", "批准前任务已停止，这次修改没有写入文档。"],
    en: ["Not applied", "The task stopped before approval, so this edit was not written."]
  },
  "in-document": {
    "zh-CN": ["修订仍在文档中", "这批修改已写成修订，可以在文档里接受或拒绝。"],
    en: ["Still in the document", "These edits are tracked changes. Accept or reject them in the document."]
  },
  handled: {
    "zh-CN": ["没有待处理的修订", "文档里已经没有这批修改的待处理修订。"],
    en: ["Nothing left to review", "The document has no pending tracked changes from these edits."]
  },
  accepted: {
    "zh-CN": ["已接受", "这批修改已在文档里接受。"],
    en: ["Accepted", "These edits were accepted in the document."]
  },
  rejected: {
    "zh-CN": ["已拒绝", "这批修改已在文档里拒绝，原内容已恢复。"],
    en: ["Rejected", "These edits were rejected in the document, and the original content is back."]
  },
  partial: {
    "zh-CN": ["部分已处理", "这批修改没有统一处理，请在文档里查看各处结果。"],
    en: ["Partly decided", "These edits were decided differently. See each place in the document."]
  },
  removed: {
    "zh-CN": ["修改已不在文档中", "这批修改已被撤销或覆盖。"],
    en: ["No longer in the document", "These edits were undone or overwritten."]
  },
  unknown: {
    "zh-CN": ["无法确认是否写入", "请先查看文档内容，再决定是否重新修改。"],
    en: ["Could not confirm", "Check the document before asking for the edit again."]
  }
};

/**
 * Explains a review that closed without a decision, or an approved edit the document refused.
 * @param review - Review to explain.
 * @param events - Document facts of the conversation.
 * @param document - Document SDK, which knows whether a request's tracked changes still wait.
 * @param locale - Display language.
 * @returns The outcome, or undefined when the review's own state says it all.
 */
export function describeReviewOutcome(review: AiChatReview, events: AiChatSnapshot["documentEvents"],
  document: Pick<AiChatWorkspaceOptions["document"], "requestPending"> | undefined, locale: "zh-CN" | "en"): ReviewOutcome | undefined {
  const kind = outcomeKind(review, events, document);
  if (kind === undefined) return undefined;
  const [label, reason] = wording[kind][locale];
  return { kind, label, reason };
}

/** @param review - Review. @param events - Document facts. @param document - Document SDK. @returns Outcome that needs explaining. */
function outcomeKind(review: AiChatReview, events: AiChatSnapshot["documentEvents"],
  document: Pick<AiChatWorkspaceOptions["document"], "requestPending"> | undefined): ReviewOutcomeKind | undefined {
  if (review.state === "pending") return undefined;
  const { operationId, target } = review.preview;
  // Undo, redo and decisions made in the document can overtake what was chosen here.
  if (target?.kind === "request" && review.progress) return progressKind(review.state, review.progress);
  if (review.state === "rejected") return undefined;
  // One review of a whole request covers changes already written; any other review comes before the write.
  if (target?.kind === "request") {
    if (review.state === "approved") return undefined;
    const pending = document?.requestPending?.(operationId);
    return pending === undefined ? "unknown" : pending ? "in-document" : "handled";
  }
  const operation = events.flatMap(event => event.type === "operation" && event.operation.id === operationId ? [event.operation] : []).at(-1);
  if (operation?.error?.code === "stale-preview") return "stale";
  if (review.state === "approved") return undefined;
  return operation?.committed ? "unknown" : "stopped";
}

/** @param state - Closed card. @param progress - What the document says. @returns Outcome that differs from the card's own state. */
function progressKind(state: "approved" | "rejected" | "expired", progress: QuireDocumentReviewProgress): ReviewOutcomeKind | undefined {
  const { waiting, accepted, rejected, removed, unknown, kept, direct } = progress;
  if (waiting + accepted + rejected + removed + unknown === 0) {
    if (direct === "accepted" || direct === "rejected") return state === (direct === "accepted" ? "approved" : "rejected") ? undefined : direct;
    return direct === "waiting" ? "unknown" : "handled";
  }
  const mixed = [waiting, accepted, rejected, removed + unknown].filter(count => count > 0).length > 1;
  if (mixed) return "partial";
  if (waiting > 0) return state === "approved" && kept ? undefined : "in-document";
  if (accepted > 0) return state === "approved" ? undefined : "accepted";
  if (rejected > 0) return state === "rejected" ? undefined : "rejected";
  return removed > 0 ? "removed" : "handled";
}
