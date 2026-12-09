
import { describe, expect, it, vi } from "vitest";
import type { QuireAiModelCompletionRequest } from "../manager/transform/types";
import { generateQuireAiPageOutline } from "./generate";

describe("page outline", () => {
  it("sends bounded excerpts in physical order and maps the returned page and nesting", async () => {
    const complete = vi.fn(async ({ prompt }: QuireAiModelCompletionRequest) => {
      expect(prompt.length).toBeLessThan(9_000);
      const pages = JSON.parse(prompt) as { page: number; text: string }[];
      expect(pages.every(entry => entry.text.length <= 450)).toBe(true);
      const page = pages[0]!.page;
      return { text: JSON.stringify([{ page, depth: 0, title: "Opening" }, { page, depth: 1, title: "Details" }]) };
    });
    const result = await generateQuireAiPageOutline({
      pages: 19,
      readPage: async page => page === 0 ? " \n " : "Page " + (page + 1) + " contains detailed instructions. ".repeat(300),
      model: { complete },
      signal: new AbortController().signal
    });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(result).toEqual([
      { page: 1, depth: 0, title: "Opening" }, { page: 1, depth: 1, title: "Details" },
      { page: 17, depth: 0, title: "Opening" }, { page: 17, depth: 1, title: "Details" }
    ]);
  });

  it("does not call a model for image-only pages or when canceled while reading a page", async () => {
    const complete = vi.fn();
    const empty = { pages: 2, model: { complete }, readPage: async () => " \n " };
    await expect(generateQuireAiPageOutline({ ...empty, signal: new AbortController().signal })).resolves.toEqual([]);
    const cancel = new AbortController();
    const readPage = vi.fn(async () => { cancel.abort(); return "Unsent content"; });
    await expect(generateQuireAiPageOutline({ ...empty, readPage, signal: cancel.signal })).rejects.toMatchObject({ name: "AbortError" });
    expect(readPage).toHaveBeenCalledTimes(1);
    expect(complete).not.toHaveBeenCalled();
  });

  it.each([
    [{ page: 3, title: "Invented destination", depth: 0 }],
    [{ page: 2, title: "Scanned page", depth: 0 }],
    [{ page: 1, title: "Missing parent", depth: 1 }],
    [{ page: 1, title: " ", depth: 0 }],
    [{ page: 1, title: "Unexpected keys", depth: 0, url: "https://example.com" }]
  ])("rejects malformed destinations and titles %j", async (...entries) => {
    const complete = vi.fn(async () => ({ text: JSON.stringify(entries) }));
    await expect(generateQuireAiPageOutline({
      pages: 2,
      model: { complete },
      readPage: async page => page === 0 ? "Opening" : "",
      signal: new AbortController().signal
    })).rejects.toThrow("invalid page outline");
  });
});
