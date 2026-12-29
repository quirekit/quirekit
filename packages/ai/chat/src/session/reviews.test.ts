import type { QuireDocumentEvent, QuireDocumentPreview, QuireDocumentReviewProgress } from "@quirekit/ai-runtime";
import { expect, it, vi } from "vitest";
import type { AiChatResponder, AiChatResponderRequest, AiChatReviewFact } from "../types";
import { createAiChatController } from "./controller";
import { createChatFixture } from "./fixture.test-support";

const waiting: QuireDocumentReviewProgress = { waiting: 2, accepted: 0, rejected: 0, removed: 0, unknown: 0 };
const rejected: QuireDocumentReviewProgress = { ...waiting, waiting: 0, rejected: 2 };

/** @param responder - Extra responder members. @returns A chat whose requests with "改" are reviewed, and what each request was told. */
function chat(responder: Partial<AiChatResponder> = {}) {
  const told: (readonly AiChatReviewFact[])[] = [];
  let sequence = 0, fail = false;
  const fixture = createChatFixture({ async respond(request: AiChatResponderRequest) {
    told.push(request.reviewUpdates ?? []);
    if (fail) throw new Error("offline");
    return { content: "done" };
  }, ...responder });
  const { document } = fixture;
  const progress = new Map<string, QuireDocumentReviewProgress>();
  vi.mocked(document.captureRequest).mockImplementation(() => ({ id: `r${++sequence}`, documentId: "fixture", documentRevision: "" }));
  document.followRequest = vi.fn((id: string, known?: QuireDocumentReviewProgress) => progress.get(id) ?? known);
  const controller = createAiChatController(fixture.options);
  /** @param id - Request. @param next - Its progress. */
  const move = (id: string, next: QuireDocumentReviewProgress) => {
    progress.set(id, next);
    fixture.emit({ type: "review-progress", requestId: id, progress: next } as QuireDocumentEvent);
  };
  vi.mocked(document.reviewRequest).mockImplementation(id => {
    if (!controller.getSnapshot().messages.at(-2)?.content.startsWith("改")) return false;
    fixture.emit({ type: "preview", preview: { id: `p-${id}`, operationId: id, target: { kind: "request", id }, changes: [{ kind: "edited", excerpt: `正文 ${id}`, formats: [] }] } as unknown as QuireDocumentPreview });
    move(id, waiting);
    return true;
  });
  /** @param prompt - Request. */
  const ask = async (prompt: string) => { controller.setDraft(prompt); await controller.submit(); };
  /** @param id - Request. @param decision - Card decision. */
  const decide = (id: string, decision: "approved" | "rejected" | "cancelled") => fixture.emit({ type: "preview-settled", previewId: `p-${id}`, decision });
  return { ...fixture, controller, told, ask, move, decide, offline: (value: boolean) => { fail = value; } };
}

it("tells the next request once what the person decided", async () => {
  const { ask, decide, move, told } = chat();
  await ask("改标题");
  decide("r1", "rejected");
  move("r1", rejected);
  await ask("继续");
  await ask("再看看");
  expect(told).toEqual([[], [{ request: "改标题", changes: ["正文 r1"], decision: "rejected", progress: rejected }], []]);
});

it("tells only the review that changed, also after undo", async () => {
  const { ask, decide, move, told } = chat();
  await ask("改标题");
  await ask("改正文");
  expect(told[1]).toMatchObject([{ request: "改标题", decision: "pending" }]);
  decide("r2", "approved");
  move("r2", { ...waiting, waiting: 0, accepted: 2 });
  await ask("继续");
  expect(told[2]).toMatchObject([{ request: "改正文", decision: "approved" }]);
  move("r2", waiting);
  await ask("继续");
  expect(told[3]).toMatchObject([{ request: "改正文", progress: waiting }]);
});

it("repeats what a request that never reached the model was meant to say", async () => {
  const { ask, decide, move, told, offline } = chat();
  await ask("改标题");
  decide("r1", "rejected");
  move("r1", rejected);
  offline(true);
  await ask("继续");
  offline(false);
  await ask("继续");
  expect(told[2]).toEqual(told[1]);
  expect(told[2]).toHaveLength(1);
});

it("keeps what was told across a reload and reads changes made meanwhile", async () => {
  const first = chat();
  await first.ask("改标题");
  await first.ask("继续");
  const { conversationId, messages, reviews, documentEvents, operationMessageIds } = first.controller.getSnapshot();
  const restore = { conversationId, messages, reviews, documentEvents, operationMessageIds };
  /** @param now - Progress the reopened document reports. @returns What the next request is told. */
  async function reopened(now: QuireDocumentReviewProgress) {
    const seen: (readonly AiChatReviewFact[])[] = [];
    const fixture = createChatFixture({ async respond(request) { seen.push(request.reviewUpdates ?? []); return { content: "done" }; } });
    fixture.document.followRequest = () => now;
    const controller = createAiChatController({ ...fixture.options, restore: structuredClone(restore) });
    controller.setDraft("继续");
    await controller.submit();
    return seen[0];
  }
  expect(await reopened(rejected)).toMatchObject([{ progress: rejected }]);
  // Reopening alone closes the card, but the document still holds the same undecided changes.
  expect(await reopened(waiting)).toEqual([]);
});

it("gives a compaction the current state of every review and does not repeat it afterwards", async () => {
  const given: (readonly AiChatReviewFact[])[] = [];
  const { ask, decide, move, told, controller } = chat({ compact: async (_model, settings) => {
    given.push(settings!.reviews!());
    return true;
  } });
  await ask("改标题");
  decide("r1", "rejected");
  move("r1", rejected);
  await controller.compactConversation!();
  expect(given).toMatchObject([[{ request: "改标题", decision: "rejected" }]]);
  await ask("继续");
  expect(told[1]).toEqual([]);
});
