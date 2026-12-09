import { describe, expect, it, vi } from "vitest";
import { decodeProofreading } from "./decode";
import { proofreadQuireAiPages } from "./generate";

const issue = {
  page: 1,
  quote: "recieve",
  context: "Staff will recieve returns.",
  replacement: "receive",
  kind: "word",
  reason: "Correct the spelling."
};

describe("fixed-page proofreading", () => {
  it("keeps only suggestions with the quoted occurrence in a verified physical excerpt", () => {
    const evidence = [{ page: 0, quote: issue.context + " The word recieve is a sample." }];
    const issues = [{ ...issue, kind: "spelling" }, { ...issue, page: 2 }, { ...issue, quote: "invented" }, { ...issue, replacement: issue.quote }];
    expect(decodeProofreading(JSON.stringify({ issues }), evidence)).toEqual({
      issues: [{ ...issue, page: 0 }],
      discarded: 3
    });
  });

  it("does not turn a shortcut documented by the author into a different command", () => {
    const context = "Increase teh indent on macOS with Ctrl+ Shift+M.";
    const raw = { page: 1, quote: "Ctrl+ Shift+M", context, kind: "consistency", reason: "Normalize the combination." };
    const evidence = [{ page: 0, quote: context }];
    const result = decodeProofreading(JSON.stringify({ issues: [
      { ...raw, replacement: "Cmd+M" }, { ...raw, replacement: "Ctrl+Shift+M" },
      { ...raw, quote: "teh", replacement: "the", kind: "word", reason: "Correct the spelling." }
    ] }), evidence);
    expect(result.issues.map(item => item.replacement)).toEqual(["the"]);
    expect(result.discarded).toBe(2);
  });

  it("preserves page fields, visual line breaks and explicit spelling examples", async () => {
    const page = [
      issue.context,
      "The test label intentionally says recieve.",
      "英文拼写错误会自动标出红色波浪线，例如 Teh quick brwn fox。",
      "清空后须复查；清空\r\n后把光标移到别处。",
      "未命名文档 · 共 页。图 3-1 系统结构。",
      "文种：中文 · Latin ·",
      "显示保持一致 。格式已保存。",
      "文字拼接并转为大写：HELLO WORLD",
      "可打开文件，，再开始。"
    ].join("\n");
    const suggestions = [
      issue,
      { ...issue, context: "The test label intentionally says recieve." },
      { ...issue, context: "Teh quick brwn fox", quote: "Teh", replacement: "The" },
      { ...issue, context: "清空 后把光标移到别处。", quote: "清空 后", replacement: "清空后" },
      { ...issue, context: "未命名文档 · 共 页。", quote: "共 页", replacement: "共 12 页" },
      { ...issue, context: "图 3-1 系统结构。", quote: "3-1", replacement: "3-2" },
      { ...issue, context: "文种：中文 · Latin ·", quote: "Latin ·", replacement: "Latin", kind: "punctuation" },
      { ...issue, context: "显示保持一致 。格式已保存。", quote: "保持一致 。格式", replacement: "保持一致。格式" },
      { ...issue, context: "文字拼接并转为大写：HELLO WORLD", quote: "文字拼接并转为大写：", replacement: "", kind: "grammar" },
      { ...issue, context: "可打开文件，，再开始。", quote: "，，", replacement: "，", kind: "punctuation" }
    ];
    const prompts: string[] = [];
    const result = await proofreadQuireAiPages({
      pages: 1, readPage: async () => page, signal: new AbortController().signal,
      model: { complete: async request => {
        const { pages }: { pages: { text: string }[] } = JSON.parse(request.prompt);
        prompts.push(pages[0]!.text);
        return { text: JSON.stringify({ issues: suggestions }) };
      } }
    });
    expect(result.issues.map(item => item.quote)).toEqual(["recieve", "，，"]);
    expect(result.discarded).toBe(8);
    expect(prompts[0]).toContain("清空\n后");
    expect(prompts[0]).toContain(issue.context);
    expect(prompts[0]).not.toContain("intentionally says recieve");
    expect(prompts[0]).not.toContain("Teh quick brwn fox");
  });

  it("retains exact context across a bounded fragment boundary and records missing text", async () => {
    const page = "x".repeat(1_785) + " " + issue.context + " " + "y".repeat(7_000);
    const readPage = vi.fn(async (index: number) => index === 0 ? page : "");
    const sizes: number[] = [];
    const checked: number[] = [];
    const output = await proofreadQuireAiPages({
      pages: 2, readPage, signal: new AbortController().signal,
      onProgress: report => { checked.push(report.checkedPages); },
      model: {
        complete: async request => {
          const batch: { pages: { page: number; text: string }[] } = JSON.parse(request.prompt);
          sizes.push(batch.pages.reduce((size, item) => size + item.text.length, 0));
          return {
            text: JSON.stringify({ issues: batch.pages.some(item => item.text.includes(issue.context)) ? [issue] : [] })
          };
        }
      }
    });
    expect(readPage.mock.calls).toEqual([[0], [1]]);
    expect(sizes.length).toBeGreaterThan(1);
    expect(sizes.every(size => size <= 1_800)).toBe(true);
    expect(checked[0]).toBe(0);
    expect(checked.at(-1)).toBe(1);
    expect(output).toEqual({ issues: [{ ...issue, page: 0 }], checkedPages: 1, skippedPages: 1, failedPages: 0, discarded: 0, truncated: false });
  });

  it("retries only an invalid batch and records a failed page without losing other completed batches", async () => {
    const calls = new Map<number, number>();
    const output = await proofreadQuireAiPages({
      pages: 3,
      readPage: async () => "x".repeat(910) + " " + issue.context,
      signal: new AbortController().signal,
      model: { complete: async request => {
        const { pages }: { pages: { page: number }[] } = JSON.parse(request.prompt);
        const page = pages[0]!.page;
        const attempts = (calls.get(page) ?? 0) + 1;
        calls.set(page, attempts);
        if (page === 2 || (page === 1 && attempts === 1)) return { text: '{"issues":[' };
        return { text: "Verified result\n" + JSON.stringify({ issues: [{ ...issue, page }] }) };
      } }
    });
    expect([...calls]).toEqual([[1, 2], [2, 2], [3, 1]]);
    expect(output.issues.map(item => item.page)).toEqual([0, 2]);
    expect(output.checkedPages).toBe(2);
    expect(output.failedPages).toBe(1);
  });

  it("rejects a response that arrives after cancellation", async () => {
    const controller = new AbortController();
    await expect(proofreadQuireAiPages({
      pages: 1, readPage: async () => issue.context, signal: controller.signal,
      model: { complete: async () => {
        controller.abort();
        return { text: JSON.stringify({ issues: [issue] }) };
      } }
    })).rejects.toHaveProperty("name", "AbortError");
  });
});
