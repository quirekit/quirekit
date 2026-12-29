import { expect, it } from "vitest";
import { createAiChatController } from "./controller";
import { createChatFixture } from "./fixture.test-support";
import { projectChatMessages } from "../transcript/projection";

/** @returns A responder that waits inside the original document request. */
function asking() {
  const fixture = createChatFixture({
    async respond(request) {
      const answers = await request.actions!.askUser([
        { title: "用途", options: ["汇报", "分享"] },
        { title: "重点", options: ["数据", "方案"], multiple: true },
        { title: "备注" }
      ], request.signal);
      return { content: JSON.stringify(answers) };
    }
  });
  const chat = createAiChatController(fixture.options);
  chat.setDraft("制作演示稿");
  const run = chat.submit();
  const card = projectChatMessages(chat.getSnapshot(), "zh-CN")[1]!.parts!.find(part => part.kind === "question")!;
  return { chat, run, card, fixture };
}

it("retains one captured target and resumes once with ordered, validated labels and custom answers", async () => {
  const { chat, run, card, fixture } = asking();
  expect(card.state).toBe("pending");
  const [first, second, third] = card.questions;
  const answers = [
    { questionId: first!.id, value: first!.options![0]!.value },
    { questionId: second!.id, value: [second!.options![1]!.value, second!.customOption!.value], custom: "风险" },
    { questionId: third!.id, value: "下周" }
  ];
  expect(chat.answerQuestion(card.id, answers.slice(0, 1))).toBe(false);
  expect(chat.answerQuestion("other", answers)).toBe(false);
  expect(fixture.document.releaseRequest).not.toHaveBeenCalled();
  expect(chat.answerQuestion(card.id, answers)).toBe(true);
  expect(chat.answerQuestion(card.id, answers)).toBe(false);
  await run;
  expect(fixture.document.captureRequest).toHaveBeenCalledTimes(1);
  expect(fixture.document.releaseRequest).toHaveBeenCalledTimes(1);
  expect(chat.getSnapshot().messages[1]?.content).toBe('[["汇报"],["方案","风险"],["下周"]]');
  expect(projectChatMessages(chat.getSnapshot(), "en")[1]!.parts![0]).toMatchObject({ state: "answered" });
  await chat.destroy();
});

it("expires restored questions whose original execution is no longer attached", async () => {
  const { chat, run, card } = asking();
  const { conversationId, messages, reviews, documentEvents, operationMessageIds } = chat.getSnapshot();
  const copy = createAiChatController({ ...createChatFixture().options,
    restore: { conversationId, messages, reviews, documentEvents, operationMessageIds } });
  expect(projectChatMessages(copy.getSnapshot(), "en")[1]!.parts![0]).toMatchObject({ state: "expired" });
  expect(copy.answerQuestion(card.id, [])).toBe(false);
  await copy.destroy();
  chat.stop();
  await run;
  await chat.destroy();
});

it("expires an unanswered question and releases its document target on stop", async () => {
  const { chat, run, card, fixture } = asking();
  chat.stop();
  await run;
  expect(chat.answerQuestion(card.id, [])).toBe(false);
  expect(projectChatMessages(chat.getSnapshot(), "en")[1]!.parts![0]).toMatchObject({ state: "expired" });
  expect(fixture.document.releaseRequest).toHaveBeenCalledTimes(1);
  await chat.destroy();
});
