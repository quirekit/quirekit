import { expect, it, vi } from "vitest";
import { createChatFixture } from "../session/fixture.test-support";
import { createAiChatController } from "../session/controller";
import type { AiChatComparison } from "./types";
import { createChatResult } from "./result";

it("keeps a closed comparison closed when a later page finishes loading", async () => {
  const controller = createAiChatController(createChatFixture().options);
  const sample: AiChatComparison = { kind:"text", label:"Page", before:"A", after:"B" };
  let finish!: (page: AiChatComparison) => void;
  const compare = vi.fn(async (index?: number) => !index ? sample : new Promise<AiChatComparison>(resolve => { finish = resolve; }));
  const card = createChatResult(controller, { title:"Draft", messageId:"id", canResume:false, comparisonCount:2, compare }, "en");
  await card.compare();
  expect(card.getSnapshot().comparison).toEqual(sample);
  const next = card.compare(1);
  await card.compare(1);
  expect(compare).toHaveBeenCalledTimes(2);
  card.close();
  finish({ ...sample, label:"Next" });
  await next;
  expect(card.getSnapshot().comparison).toBeUndefined();
  expect(card.getSnapshot().working).toBe(false);
  await controller.destroy();
});

it("requires a separate confirmation and checks that a joint restore is still available", async () => {
  const controller = createAiChatController(createChatFixture().options);
  const restoreCheckpoint = vi.fn(async () => false);
  const card = createChatResult({ ...controller, restoreCheckpoint },
    { title:"Draft", messageId:"id", canResume:false, restore:async () => true }, "en");
  await card.restore(false);
  card.confirm(true);
  await card.restore(true);
  expect(restoreCheckpoint).not.toHaveBeenCalled();
  await card.restore(false);
  expect(restoreCheckpoint).toHaveBeenCalledExactlyOnceWith("id", false);
  expect(card.getSnapshot().confirming).toBe(false);
  expect(card.getSnapshot().notice).toMatch(/kept/);
  await controller.destroy();
});
