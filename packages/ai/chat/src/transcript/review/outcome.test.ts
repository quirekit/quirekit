import { expect, it, vi } from "vitest";
import type { AiChatReview, AiChatSnapshot } from "../../types";
import { describeReviewOutcome } from "./outcome";

/** @param state - Review state. @param kind - Reviewed target. @returns Review of one edit. */
function review(state: AiChatReview["state"], kind = "document-blocks"): AiChatReview {
  return { messageId: "m", state, preview: { id: "p", operationId: "o", target: { kind, id: "t" } } } as unknown as AiChatReview;
}
/** @param operation - Reported fields. @returns Conversation facts. */
function events(operation: object): AiChatSnapshot["documentEvents"] {
  return [{ type: "operation", operation: { id: "o", ...operation } }] as unknown as AiChatSnapshot["documentEvents"];
}

it("tells a refused write from a stopped one", () => {
  expect(describeReviewOutcome(review("approved"), events({ error: { code: "stale-preview" } }), undefined, "zh-CN")).toMatchObject({ kind: "stale", label: "未写入" });
  expect(describeReviewOutcome(review("expired"), [], undefined, "en")).toMatchObject({ kind: "stopped", label: "Not applied" });
  expect(describeReviewOutcome(review("approved"), events({ committed: true }), undefined, "en")).toBeUndefined();
  expect(describeReviewOutcome(review("pending"), [], undefined, "en")).toBeUndefined();
});

it("asks the document whether a request's tracked changes still wait", () => {
  const requestPending = vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(false).mockReturnValueOnce(undefined);
  const kinds = [1, 2, 3].map(() => describeReviewOutcome(review("expired", "request"), [], { requestPending }, "zh-CN")?.kind);
  expect(kinds).toEqual(["in-document", "handled", "unknown"]);
  expect(requestPending).toHaveBeenCalledWith("o");
});

it("shows what undo, redo and decisions in the document made of a request", () => {
  const none = { waiting: 0, accepted: 0, rejected: 0, removed: 0, unknown: 0 };
  /** @param state - Card state. @param progress - Counts that differ from zero. @returns Outcome kind. */
  const kind = (state: AiChatReview["state"], progress: object) =>
    describeReviewOutcome({ ...review(state, "request"), progress: { ...none, ...progress } }, [], undefined, "zh-CN")?.kind;
  expect(kind("approved", { accepted: 2 })).toBeUndefined();
  expect(kind("approved", { waiting: 2, kept: true })).toBeUndefined();
  expect(kind("approved", { waiting: 2 })).toBe("in-document");
  expect(kind("approved", { removed: 2 })).toBe("removed");
  expect(kind("rejected", { rejected: 2 })).toBeUndefined();
  expect(kind("rejected", { waiting: 2 })).toBe("in-document");
  expect(kind("expired", { rejected: 2 })).toBe("rejected");
  expect(kind("expired", { rejected: 1, waiting: 1 })).toBe("partial");
});
