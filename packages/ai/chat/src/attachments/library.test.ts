import { expect, it, vi } from "vitest";
import { createAiChatController } from "../session/controller";
import { createChatFixture } from "../session/fixture.test-support";
import { readAiChatAttachments } from "./read";
import { hydrateFiles, storedMessages } from "./library";
import type { AiChatResponderRequest } from "../types";

it("persists originals by explicit choice, reparses through policy and withdraws all future access", async () => {
  const requests: AiChatResponderRequest[] = [];
  const fixture = createChatFixture({ async respond(turn) { requests.push(turn); return { content: "ok" }; } });
  const parse = vi.fn(async () => [{ name: "page", text: "income" }]);
  const options = { parsers: [{ accept: [".ref"], parse, remote: true }], allowRemote: vi.fn(async () => true), renderer: () => async () => [] };
  const config = { ...fixture.options, attachments: options };
  const chat = createAiChatController(config);
  const file = new File(["bytes"], "table.ref");
  const result = await readAiChatAttachments([file], 0, undefined, { options });
  const messages = () => chat.getSnapshot().messages;
  const manage = (action: "retain" | "reparse" | "forget" | "remove") =>
    chat.manageFile!(messages()[0]!.attachments![0]!, action, new AbortController().signal);
  try {
    chat.setDraftAttachments(result.accepted);
    chat.setDraft("Read");
    expect(result.rejected).toEqual([]);
    await chat.submit({ attachments: result.accepted });
    expect(storedMessages(messages())[0]!.attachments![0]!.original).toBeUndefined();
    expect(await manage("retain")).toBe(true);
    const kept = storedMessages(messages());
    expect(kept[0]!.attachments![0]!.original).toBe(file);
    expect(kept[0]!.attachments![0]!.renderPages).toBeUndefined();
    expect(hydrateFiles(kept, config)[0]!.attachments![0]!.renderPages).toBeTypeOf("function");
    expect(await manage("reparse")).toBe(true);
    expect(options.allowRemote).toHaveBeenCalledTimes(2);
    expect(parse).toHaveBeenCalledTimes(2);
    expect(await manage("forget")).toBe(true);
    expect(storedMessages(messages())[0]!.attachments![0]!.original).toBeUndefined();
    expect(await manage("remove")).toBe(true);
    chat.setDraft("Follow-up");
    await chat.submit();
    expect(messages()[0]!.attachments).toEqual([]);
    expect(requests.at(-1)!.previousAttachments ?? []).toEqual([]);
  } finally { await chat.destroy(); }
});
