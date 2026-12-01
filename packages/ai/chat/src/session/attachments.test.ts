import { expect, it, vi } from "vitest";
import { createAiChatController } from "./controller";
import { createChatFixture } from "./fixture.test-support";
import type { AiChatAttachment } from "../attachments/types";
import type { AiChatResponderResult } from "../types";

const image: AiChatAttachment = { id: "a1", name: "shot.png", mediaType: "image/png", size: 4, kind: "image", data: "iVBO" };

it("sends attachments with the request, keeps them on the user message and allows a request of files alone", async () => {
  const fixture = createChatFixture();
  const controller = createAiChatController(fixture.options);
  await controller.submit({ attachments: [image] });
  expect(fixture.options.responder.respond).toHaveBeenCalledWith(expect.objectContaining({ prompt: "", attachments: [image] }));
  expect(controller.getSnapshot().messages[0]).toMatchObject({ role: "user", attachments: [image] });
  await controller.destroy();
});

it("queues attachments with a follow-up", async () => {
  let release!: () => void;
  const fixture = createChatFixture({ respond: vi.fn(() => new Promise<AiChatResponderResult>(resolve => { release = () => resolve({ content: "done" }); })) });
  const controller = createAiChatController(fixture.options);
  controller.setDraft("first");
  const first = controller.submit();
  expect(controller.enqueue({ attachments: [image] })).toBe(true);
  release();
  await first;
  await vi.waitFor(() => expect(fixture.options.responder.respond).toHaveBeenCalledTimes(2));
  expect(vi.mocked(fixture.options.responder.respond).mock.calls[1]![0]).toMatchObject({ attachments: [image] });
  release();
  await controller.destroy();
});
