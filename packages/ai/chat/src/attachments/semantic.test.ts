import { expect, it, vi } from "vitest";
import { createAiChatSemanticRank } from "./semantic";

it("ranks semantic neighbors locally, batches once and stops on cancellation", async () => {
  const sections = [{ name: "a", text: "wages" }, { name: "b", text: "bicycle" }];
  const encoder = vi.fn(async (texts: readonly string[]) => texts.map(text => text.includes("bicycle") ? [1, 0] : [0, 2]));
  const rank = createAiChatSemanticRank(encoder);
  const controller = new AbortController();
  expect(await rank("payroll", sections, controller.signal)).toEqual([0]);
  expect(await rank("bicycle", sections, controller.signal)).toEqual([1]);
  expect(encoder).toHaveBeenCalledTimes(3);
  controller.abort();
  await expect(rank("payroll", sections, controller.signal)).rejects.toThrow();
});
