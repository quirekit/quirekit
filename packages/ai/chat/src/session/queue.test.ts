import { describe, expect, it, vi } from "vitest";
import type { AiChatResponderRequest } from "../types";
import { createAiChatController } from "./controller";
import { createChatFixture } from "./fixture.test-support";

/** @returns A controllable responder and document with a movable selection. */
function setup() {
  let selection = "start";
  const calls: AiChatResponderRequest[] = [];
  let finish!: (value: { content: string }) => void;
  let fail!: (error: Error) => void;
  const fixture = createChatFixture({ respond: request => new Promise((resolve, reject) => {
    calls.push(request); finish = resolve; fail = reject;
    request.signal.addEventListener("abort", () => reject(new Error("stopped")), { once: true });
  }) });
  vi.mocked(fixture.document.captureRequest).mockImplementation(() => ({
    id: selection, documentId: "doc", documentRevision: "rev"
  }));
  const controller = createAiChatController(fixture.options);
  controller.setDraft("first");
  const first = controller.submit();
  /** @param text - New selection and prompt. @returns Whether capture succeeded. */
  function enqueue(text: string): boolean {
    selection = text; controller.setDraft(text); return controller.enqueue();
  }
  return { ...fixture, controller, first, calls, enqueue, finish: () => finish({ content: "done" }), fail: () => fail(new Error("failed")) };
}

describe("follow-up requests", () => {
  it("runs captured requests in order, skips withdrawn items and preserves the newer draft", async () => {
    const f = setup();
    expect(f.enqueue("second")).toBe(true);
    f.enqueue("withdrawn"); const id = f.controller.getSnapshot().queued[1]!.id;
    f.enqueue("fourth");
    expect(f.controller.withdrawQueued(id)).toBe("withdrawn");
    expect(f.controller.withdrawQueued(id)).toBeUndefined();
    f.controller.setDraft("still writing");
    expect(f.calls.map(call => call.prompt)).toEqual(["first"]);
    f.finish(); await f.first;
    expect(f.calls.map(call => [call.prompt, call.requestId])).toEqual([["first", "start"], ["second", "second"]]);
    f.finish(); await vi.waitFor(() => expect(f.calls).toHaveLength(3));
    f.finish(); await vi.waitFor(() => expect(f.controller.getSnapshot().pending).toBe(false));
    expect(f.calls[2]?.requestId).toBe("fourth");
    expect(f.document.captureRequest).toHaveBeenCalledTimes(4);
    expect(vi.mocked(f.document.releaseRequest).mock.calls.flat()).toEqual(["withdrawn", "start", "second", "fourth"]);
    expect(f.controller.getSnapshot()).toMatchObject({ queued: [], draft: "still writing" });
  });

  it.each(["stop", "error"])("pauses after %s and resumes with the policy and model accepted at enqueue", async end => {
    const f = setup();
    f.enqueue("later"); f.enqueue("last"); f.controller.setDraft("new draft");
    if (end === "stop") f.controller.stop(); else f.fail();
    await f.first;
    expect(f.controller.getSnapshot().queued).toHaveLength(2);
    expect(f.calls).toHaveLength(1);
    f.controller.selectModel("second"); f.controller.selectAuthorizationMode("full-access");
    await f.controller.submit();
    expect(f.calls).toHaveLength(1);
    const next = f.controller.resumeQueue();
    expect(f.calls[1]).toMatchObject({ prompt: "later", model: { id: "first" }, authorizationMode: "request-approval" });
    // Document hosts consult this effective policy at each write and at the end-of-turn review.
    expect(f.controller.getSnapshot().authorizationMode).toBe("request-approval");
    f.finish(); await next;
    f.finish(); await vi.waitFor(() => expect(f.controller.getSnapshot().pending).toBe(false));
    expect(f.controller.getSnapshot()).toMatchObject({ draft: "new draft", selectedModelId: "second", authorizationMode: "full-access" });
  });

  it.each(["reset", "destroy"] as const)("releases unsent targets exactly once on %s and never restores them into a new binding", async action => {
    const f = setup(); f.enqueue("later"); f.controller.setDraft("new draft");
    const restored = createAiChatController({ ...createChatFixture().options, restore: f.controller.getSnapshot() });
    expect(restored.getSnapshot()).toMatchObject({ pending: false, queued: [] });
    await restored.destroy();
    await f.controller[action](); await f.first;
    expect(vi.mocked(f.document.releaseRequest).mock.calls.flat().sort()).toEqual(["later", "start"]);
    expect(f.calls).toHaveLength(1);
    expect(f.controller.getSnapshot()).toMatchObject({ pending: false, queued: [] });
    if (action === "reset") expect(f.controller.getSnapshot()).toMatchObject({ queued: [], messages: [], draft: "new draft" });
  });

  it("lets a subscriber reset during dispatch before the responder starts", async () => {
    const f = setup(); f.enqueue("next");
    let reset: Promise<void> | undefined;
    f.controller.subscribe(snapshot => {
      if (snapshot.messages.at(-2)?.content === "next" && snapshot.queued.length === 0) reset = f.controller.reset();
    });
    f.finish(); await f.first; await reset;
    expect(f.calls).toHaveLength(1);
    expect(f.controller.getSnapshot()).toMatchObject({ pending: false, queued: [], messages: [] });
    expect(vi.mocked(f.document.releaseRequest).mock.calls.flat()).toEqual(["start", "next"]);
  });

  it("retains a draft if its target cannot be captured", async () => {
    const f = setup();
    vi.mocked(f.document.captureRequest).mockImplementationOnce(() => { throw new Error("closed"); });
    expect(f.enqueue("next")).toBe(false);
    expect(f.controller.getSnapshot()).toMatchObject({ draft: "next", queued: [] });
    f.finish(); await f.first;
    expect(f.calls).toHaveLength(1);
  });

  it("still returns withdrawn text and resets the remaining queue when a host rejects release", async () => {
    const f = setup(); f.enqueue("keep the text"); f.enqueue("discard");
    vi.mocked(f.document.releaseRequest).mockImplementation(() => { throw new Error("binding closed"); });
    expect(f.controller.withdrawQueued(f.controller.getSnapshot().queued[0]!.id)).toBe("keep the text");
    await f.controller.reset();
    expect(f.controller.getSnapshot()).toMatchObject({ pending: false, queued: [], messages: [] });
    expect(f.calls).toHaveLength(1);
  });
});
