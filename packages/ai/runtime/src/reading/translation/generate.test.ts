import { describe, expect, it, vi } from "vitest";
import type { QuireAiModelCompletionRequest } from "../../manager/transform/types";
import { translateQuireAiPages } from "./generate";
import type { QuireAiPageTranslation } from "./types";

/** @param request Completion for one bounded group. @returns The original segments and their assigned IDs. */
function input(request: QuireAiModelCompletionRequest): { targetLanguage: string; segments: { id: number; text: string }[] } {
  return JSON.parse(request.prompt);
}

/** @param request Completion for one bounded group. @returns Mock translations in the opposite response order. */
function translate(request: QuireAiModelCompletionRequest) {
  const { segments } = input(request);
  return { text: JSON.stringify({ translations: segments.reverse().map(({ id, text }) => ({ id, text: `译：${text}` })) }) };
}

describe("fixed-page translation", () => {
  it("preserves host layout paragraph identities for a derived copy", async () => {
    const complete = vi.fn(async (request: QuireAiModelCompletionRequest) => translate(request));
    const readPage = vi.fn(async () => "unstructured page text");
    const onPage = vi.fn();
    await translateQuireAiPages({
      model: { complete }, targetLanguage: "en", pages: 1, readPage,
      readExcerpts: async () => [{ start: 7, source: "标题" }, { start: 15, source: "连续\n两行" }],
      onPage, signal: new AbortController().signal
    });
    expect(readPage).not.toHaveBeenCalled();
    expect(input(complete.mock.calls[0]![0]).segments.map(segment => segment.text)).toEqual(["标题", "连续\n两行"]);
    expect(onPage).toHaveBeenCalledWith({ page: 0, state: "translated", fragments: [
      { start: 7, source: "标题", translation: "译：标题" },
      { start: 15, source: "连续\n两行", translation: "译：连续\n两行" }
    ] });
  });

  it("covers every fragment in physical order, retaining exact text offsets and reporting absent pages", async () => {
    const source = [
      "   " + "产品导览和功能介绍。\r\n".repeat(70) + "Latin42🧪".repeat(135),
      " ",
      "同样的产品导览",
      "read error"
    ];
    const model = { complete: vi.fn(async (request: QuireAiModelCompletionRequest) => translate(request)) };
    const results: QuireAiPageTranslation[] = [];
    await translateQuireAiPages({
      pages: source.length, model, targetLanguage: "zh-Hans", signal: new AbortController().signal,
      readPage: async page => {
        if (page === 3) throw new Error("Unreadable page");
        return source[page]!;
      },
      onPage: page => results.push(page)
    });
    expect(results.sort((a, b) => a.page - b.page).map(page => page.state)).toEqual(["translated", "empty", "translated", "incomplete"]);
    const fragments = results.find(page => page.page === 0)!.fragments;
    expect(fragments.length).toBeGreaterThan(3);
    expect(fragments.map(fragment => fragment.source).join("").replace(/\s/gu, "")).toBe(source[0]!.replace(/\s/gu, ""));
    for (const fragment of fragments) {
      expect(source[0]!.slice(fragment.start, fragment.start + fragment.source.length)).toBe(fragment.source);
      expect(fragment.source).not.toMatch(/[\uD800-\uDFFF]/u);
      expect(fragment.translation).toBe(`译：${fragment.source}`);
    }
    for (const [request] of model.complete.mock.calls) {
      expect(input(request).targetLanguage).toBe("zh-Hans");
      expect(input(request).segments.reduce((count, item) => count + item.text.length, 0)).toBeLessThanOrEqual(1350);
    }
  });

  it("sends just the selected physical excerpts and retries an incomplete batch", async () => {
    const readPage = vi.fn(async () => "unselected text");
    const complete = vi.fn(async (request: QuireAiModelCompletionRequest) => translate(request))
      .mockResolvedValueOnce({ text: '{"translations":[]}' });
    const onPage = vi.fn();
    await translateQuireAiPages({
      model: { complete }, pages: 10, targetLanguage: "en", selection: [{ page: 4, quote: "链接与书签" }],
      readPage, onPage, signal: new AbortController().signal
    });
    expect(readPage).not.toHaveBeenCalled();
    expect(complete).toHaveBeenCalledTimes(2);
    expect(input(complete.mock.calls[0]![0]).segments).toEqual([{ id: 0, text: "链接与书签" }]);
    expect(onPage).toHaveBeenCalledWith({ page: 4, state: "translated", fragments: [{ start: 0, source: "链接与书签", translation: "译：链接与书签" }] });
  });

  it("rejects duplicate IDs and retains translations in other groups of an incomplete page", async () => {
    const onPage = vi.fn();
    const complete = vi.fn(async (request: QuireAiModelCompletionRequest) => translate(request))
      .mockResolvedValueOnce({ text: '{"translations":[{"id":0,"text":"A"},{"id":0,"text":"B"}]}' })
      .mockResolvedValueOnce({ text: '{"translations":[{"id":0,"text":"A"},{"id":0,"text":"B"}]}' });
    await translateQuireAiPages({
      model: { complete }, pages: 1, targetLanguage: "en", readPage: async () => "一".repeat(1400) + "结束",
      onPage, signal: new AbortController().signal
    });
    expect(complete).toHaveBeenCalledTimes(3);
    expect(onPage).toHaveBeenCalledWith({
      page: 0, state: "incomplete", fragments: [{ start: 1200, source: "一".repeat(200) + "结束", translation: "译：" + "一".repeat(200) + "结束" }]
    });
  });

  it("bounds in-flight pages and publishes no late reply after cancellation", async () => {
    const controller = new AbortController();
    let resolve!: (response: { text: string }) => void;
    const deferred = new Promise<{ text: string }>(done => { resolve = done; });
    const complete = vi.fn((_request: QuireAiModelCompletionRequest) => deferred);
    const readPage = vi.fn(async () => "Page body");
    const onPage = vi.fn();
    const work = translateQuireAiPages({ model: { complete }, pages: 24, targetLanguage: "en", readPage, onPage, signal: controller.signal });
    await vi.waitFor(() => expect(complete).toHaveBeenCalledTimes(3));
    controller.abort();
    resolve({ text: '{"translations":[{"id":0,"text":"Late result"}]}' });
    await expect(work).rejects.toHaveProperty("name", "AbortError");
    expect(readPage).toHaveBeenCalledTimes(3);
    expect(onPage).not.toHaveBeenCalled();
  });
});
