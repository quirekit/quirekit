import { expect, it, vi } from "vitest";
import type { QuireAiModelCompletionRequest } from "../../manager/transform/types";
import { matchWorkbookSearchValues } from "./search";

it("classifies every batch of scoped display strings and resolves only its numbered entries", async () => {
  const values = Array.from({ length: 130 }, (_, index) => index === 128 ? "0007" : `显示值 ${index}`);
  const signal = new AbortController().signal;
  const complete = vi.fn(async ({ prompt }: QuireAiModelCompletionRequest) => {
    const data = JSON.parse(prompt) as { query: string; values: { id: number; text: string }[] };
    expect(data.query).toBe("需要收款");
    expect(data.values.every(value => Object.keys(value).join(",") === "id,text")).toBe(true);
    return { text: data.values[0]!.id === 1 ? "[4,1]" : "```json\n[129]\n```" };
  });
  await expect(matchWorkbookSearchValues({ complete }, " 需要收款 ", values, signal)).resolves.toEqual([0, 3, 128]);
  expect(complete).toHaveBeenCalledTimes(2);
  expect(complete).toHaveBeenLastCalledWith(expect.objectContaining({ signal, prompt: expect.stringContaining('"text":"0007"') }));
});

it.each(["[0]", "[3]", "[1,1]", '["1"]', '{"ids":[1]}'])("rejects an ungrounded response %s", async text => {
  await expect(matchWorkbookSearchValues({ complete: async () => ({ text }) }, "欠款", ["待收", "结清"],
    new AbortController().signal)).rejects.toHaveProperty("code", "invalid-input");
});

it("checks total input before sending and discards a reply after cancellation", async () => {
  const lifetime = new AbortController();
  const complete = vi.fn(async () => { lifetime.abort(); return { text: "[1]" }; });
  const model = { complete };
  await expect(matchWorkbookSearchValues(model, "待收", [ "字".repeat(32_767) ], lifetime.signal)).rejects.toHaveProperty("code", "resource-limit");
  expect(complete).not.toHaveBeenCalled();
  await expect(matchWorkbookSearchValues(model, "待收", ["未回款"], lifetime.signal)).rejects.toHaveProperty("name", "AbortError");
});
