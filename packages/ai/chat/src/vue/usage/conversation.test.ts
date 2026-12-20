import { expect, it } from "vitest";
import type { AiChatMessage } from "../../types";
import { conversationUsage } from "./conversation";

it("counts cached input once, keeps reported use separate from completion and suppresses unpriced estimates", () => {
  const turn = (cacheRead: number): AiChatMessage => ({ id: "task", modelId: "m", createdAt: "", role: "assistant", content: "", status: "complete",
    parts: [{ kind: "trace", id: "step", entry: { kind: "agent", id: "a", runId: "r", startedAt: "", status: "succeeded", label: "",
      durationMs: 100, requests: [{ tools: [], toolFailures: 0, attempt: 1, tokens: { input: 100, output: 5, cacheRead, cacheWrite: 0 } }] } }] });
  const turns = [turn(0), turn(80)];
  expect(conversationUsage(turns)[0]!.price).toBeUndefined();
  const [summary] = conversationUsage(turns, { m: { input: 2, cacheRead: 1, output: 4, currency: "CNY" } });
  expect(summary).toMatchObject({ first: { cacheRead: 0 }, later: { cacheRead: 80 }, price: 0.00036, p95: 100 });
});
