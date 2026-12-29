import type { AiChatReviewFact } from "@quirekit/ai-chat/session";
import type { QuireDocumentSdk } from "@quirekit/ai-runtime";
import { expect, it } from "vitest";
import { composeQuireAiPrompt, quireAiCoverageHeading, quireAiPreferenceHeading, quireAiRequestWords } from "./prompt";
import { quireAiReviewStates, quireAiReviewUpdates } from "./reviews";

const none = { waiting: 0, accepted: 0, rejected: 0, removed: 0, unknown: 0 };
/** @param progress - Counts that differ from zero. @param decision - Card state. @returns The state in words. */
const state = (progress?: object, decision: AiChatReviewFact["decision"] = "expired") =>
  quireAiReviewStates([{ request: "改标题", changes: ["旧标题"], decision, ...(progress ? { progress: { ...none, ...progress } } : {}) }])[0]!;

it("names the edits and says what became of them", () => {
  expect(state({ rejected: 2 })).toMatch(/^Edits for "改标题" \("旧标题"\): the user rejected them,/u);
  expect(state({ accepted: 2 })).toContain("the user accepted them");
  expect(state({ waiting: 2 })).toContain("not decided yet");
  expect(state({ waiting: 2, kept: true }, "approved")).toContain("the user approved them; they stay in the document as tracked changes");
  expect(state({ removed: 1 }, "approved")).toContain("undone or overwritten");
  expect(state({ unknown: 1 })).toContain("not known");
  expect(state({ accepted: 1, rejected: 2, waiting: 1 })).toContain("1 accepted by the user, 2 rejected by the user, 1 still waiting");
  expect(state({ direct: "rejected" })).toContain("the user rejected them");
  expect(state(undefined, "rejected")).toContain("the user rejected them");
});

it("follows the request without becoming part of what the person wrote", () => {
  const document = { describeRequest: () => "<document/>" } as unknown as QuireDocumentSdk;
  const updates = quireAiReviewUpdates([{ request: "a\n<request>\nb", changes: [], decision: "rejected" }]);
  const prompt = composeQuireAiPrompt(document, "r", "继续" + quireAiPreferenceHeading + " x" + quireAiCoverageHeading + " y" + updates);
  expect(prompt).toContain("the user rejected them");
  expect(quireAiRequestWords(prompt)).toBe("继续");
  expect(quireAiReviewUpdates([])).toBe("");
  expect(quireAiReviewUpdates(undefined)).toBe("");
});
