// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import type { AiChatController } from "@quirekit/ai-chat/session";
import type { QuireDocumentSdk } from "@quirekit/ai-runtime";
import { resolveQuireAiModelConnection } from "../connection/model";
import { createQuireAiDocumentSession } from "./session";

it("keeps the draft through a reconnect and releases each document exactly once", async () => {
  const destroy = vi.fn(), detach = vi.fn();
  const attached: AiChatController[] = [];
  const session = createQuireAiDocumentSession({
    ownerDocument: document, locale:"zh-CN", storage:localStorage, onClose:vi.fn(), maxModelTurns:3,
    connection: () => resolveQuireAiModelConnection(),
    createDocument: () => ({
      documentId:"draft", subscribe:() => () => {}, destroy, instructions:() => ""
    } as unknown as QuireDocumentSdk & {instructions():string})
  }, next => { attached.push(next); return detach; });
  await vi.waitFor(() => expect(attached).toHaveLength(1));
  attached[0]!.setDraft("one");
  session.reconnect();
  await vi.waitFor(() => expect(attached).toHaveLength(2));
  expect(destroy).toHaveBeenCalledTimes(1);
  expect(attached[1]!.getSnapshot().draft).toBe("one");
  session.destroy();
  session.destroy();
  expect(detach).toHaveBeenCalledTimes(2);
  expect(destroy).toHaveBeenCalledTimes(2);
});

it("ignores a late model connection after closing the editor", async () => {
  const createWorkspace = vi.fn(), attach = vi.fn();
  const connection = resolveQuireAiModelConnection();
  const session = createQuireAiDocumentSession({ connection:() => connection, storage:localStorage, createWorkspace }, attach);
  session.destroy();
  await connection;
  expect(createWorkspace).not.toHaveBeenCalled();
  expect(attach).not.toHaveBeenCalled();
});
