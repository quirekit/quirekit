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

it("scopes follow-up files to successful turns of one conversation and one model", async () => {
  const fixture = createChatFixture();
  const controller = createAiChatController(fixture.options);
  const document: AiChatAttachment = { ...image, name: "data.docx", kind: "document", data: "", parts: [{ name: "合同", text: "验收" }] };
  await controller.submit({ attachments: [document] });
  controller.setDraft("付款条件呢");
  await controller.submit();
  const inputs = vi.mocked(fixture.options.responder.respond).mock.calls;
  expect(inputs[1]![0].previousAttachments).toEqual([document]);
  expect(inputs[1]![0].attachments).toBeUndefined();
  controller.selectModel("second");
  controller.setDraft("other model");
  await controller.submit();
  expect(inputs[2]![0].previousAttachments).toBeUndefined();
  controller.selectModel("first");
  await controller.reset();
  controller.setDraft("another conversation");
  await controller.submit();
  expect(inputs[3]![0].previousAttachments).toBeUndefined();
  await controller.destroy();
});

it("enforces restrictions before capturing a document request", async () => {
  const fixture = createChatFixture();
  const controller = createAiChatController({ ...fixture.options, attachments: { maxFiles: 0 } });
  controller.setDraft("Keep me");
  await controller.submit({ attachments: [image] });
  expect(controller.getSnapshot().draft).toBe("Keep me");
  expect(fixture.document.captureRequest).not.toHaveBeenCalled();
  await controller.destroy();
});

it("offers only recognized text to a text model and leaves the visible original intact", async () => {
  const fixture = createChatFixture();
  const ocr = vi.fn(async (source: Blob) => "本地结果 " + source.type);
  const controller = createAiChatController({ ...fixture.options, attachments: { ocr, models: { first: { previewChars: 18 } } } });
  await controller.submit({ attachments: [image] });
  const request = vi.mocked(fixture.options.responder.respond).mock.calls[0]![0];
  expect(request.attachments?.[0]).toMatchObject({ kind: "text", mediaType: "text/plain", data: "本地结果 image/png" });
  expect(request.attachmentPreviewChars).toBe(18);
  expect(controller.getSnapshot().messages[0]!.attachments).toEqual([image]);
  await controller.destroy();
});

it("can require explicit attachment on every turn, even for the same model", async () => {
  const fixture = createChatFixture();
  const controller = createAiChatController({ ...fixture.options, attachments: { reuse: "explicit" } });
  await controller.submit({ attachments: [{ ...image, kind: "text", name: "notes.txt", data: "proposal" }] });
  controller.setDraft("continue");
  await controller.submit();
  expect(vi.mocked(fixture.options.responder.respond).mock.calls[1]![0].previousAttachments).toBeUndefined();
  await controller.destroy();
});
