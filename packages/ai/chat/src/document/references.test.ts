import { expect, it, vi } from "vitest";
import { createChatFixture } from "../session/fixture.test-support";
import { createAiChatController } from "../session/controller";
import { chosenReferences, recoveredReferences } from "../vue/composer/mentions";
import { createAiChatPageReferences } from "./pages";

it("links only successful reads using the original arguments, and rechecks page count on navigation", async () => {
  const reveal = vi.fn(() => true);
  let pages = 50;
  const references = createAiChatPageReferences(() => pages, reveal);
  expect(references.find("", true)).toHaveLength(12);
  expect(references.find("第17页", true)).toEqual([{ key: "page:17", label: "第 17 页" }]);
  const { options } = createChatFixture({ async respond(request) {
    for (const [id, page] of [17, 17, 23, 99].entries()) {
      const call = { id: String(id), runId: request.id, kind: "tool-call" as const, label: "read", startedAt: "", toolName: "document_read" };
      request.onTrace({ ...call, status: "running", arguments: { page } });
      request.onTrace({ ...call, status: page === 23 ? "failed" : "succeeded" });
    }
    return { content: "Page 9" };
  } });
  const controller = createAiChatController({ ...options, references });
  controller.setDraft("read");
  await controller.submit();
  const answer = controller.getSnapshot().messages.at(-1)!;
  expect(answer.references).toEqual([{ key: "page:17", label: "第 17 页" }]);
  expect(references.locate("page:17")).toBe(true);
  pages = 16;
  expect(references.locate("page:17")).toBe(false);
  expect(reveal).toHaveBeenCalledTimes(1);
  controller.destroy();
});

it("resolves queued picks when dispatched and never sends an expired address", async () => {
  const prompts: string[] = [];
  let address = "b1";
  const { options, document } = createChatFixture({ async respond(request) {
    prompts.push(request.prompt);
    return { content: "OK" };
  } });
  const item = { key: "block", label: "Title" };
  const controller = createAiChatController({ ...options, references: {
    find: () => [item], locate: () => true, resolve: () => address ? { ...item, address } : undefined
  } });
  controller.setDraft("literal @Title");
  const first = controller.submit();
  controller.setDraft("check @Title");
  expect(controller.enqueue({ references: [item] })).toBe(true);
  address = "b5";
  await first;
  await vi.waitFor(() => expect(controller.getSnapshot().pending).toBe(false));
  expect(prompts).toEqual(["literal @Title", "check @Title\n@Title → b5"]);
  address = "";
  controller.setDraft("review @Title");
  await controller.submit({ references: [item] });
  expect(controller.getSnapshot().errorCode).toBe("stale-revision");
  expect(prompts).toHaveLength(2);
  expect(document.releaseRequest).toHaveBeenCalledTimes(3);
  controller.destroy();
});

it("restores duplicate paragraph names to the occurrences the user actually picked", () => {
  const text = "@Title @Title @Title";
  const picked = chosenReferences(text, [7, 14].map(from => ({
    kind: "mention", id: String(from), key: "doc:" + from, text: "@Title", from, to: from + 6
  })));
  const restored = recoveredReferences(text, 2, picked);
  expect(restored.map(token => [token.from, token.key])).toEqual([[9, "doc:7"], [16, "doc:14"]]);
});
