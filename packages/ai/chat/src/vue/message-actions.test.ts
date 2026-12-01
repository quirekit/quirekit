import { describe, expect, it } from "vitest";
import type { AiChatMessage } from "../types";
import { messageActions } from "./message-actions";

/** @param overrides - Fields to change. @returns An assistant message. */
const answer = (overrides: Partial<AiChatMessage> = {}): AiChatMessage => ({ id: "a", role: "assistant", content: "done", createdAt: "", ...overrides });
const all = { switchModel: true, compact: true, branch: true };
/** @param actions - Actions. @returns Their ids. */
const ids = (actions: readonly { id: string }[]) => actions.map(action => action.id);

describe("messageActions", () => {
  it("offers to branch from a finished answer only when conversations are stored", () => {
    expect(ids(messageActions(answer(), false, true, true, all, "zh-CN"))).toEqual(["branch"]);
    expect(messageActions(answer(), false, true, true, { ...all, branch: false }, "zh-CN")).toEqual([]);
  });

  it("offers another model and compacting where they can get past the failure", () => {
    expect(ids(messageActions(answer({ errorCode: "context-exceeded", status: "error" }), true, true, false, all, "zh-CN")))
      .toEqual(["retry-other-model", "compact", "restore-prompt"]);
    expect(ids(messageActions(answer({ errorCode: "rate-limited", status: "error" }), true, true, false, all, "zh-CN")))
      .toEqual(["retry-other-model", "restore-prompt"]);
    expect(ids(messageActions(answer({ errorCode: "cancelled", status: "stopped" }), true, true, false, all, "zh-CN"))).toEqual(["restore-prompt"]);
    expect(ids(messageActions(answer({ errorCode: "rate-limited", status: "error" }), true, true, false, { switchModel: false }, "zh-CN"))).toEqual(["restore-prompt"]);
  });
});
