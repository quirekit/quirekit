import { explicitQuestionRange } from "./range";
import { expect, it, vi } from "vitest";
import { readQuireAiPages } from "../generate";
import type { QuireAiPageReadingRequest } from "../types";

type SeenPage = { page: number; text: string };

/** @param prompt Model input. @returns Physical pages received by the model. */
function passages(prompt: string): SeenPage[] {
  return JSON.parse(prompt).pages;
}

it("reads just the last physical page when a question expressly limits the evidence", async () => {
  const quote = "The reserve key is at the north desk.";
  const readPage = vi.fn(async (page: number) => page === 2052 ? quote : `Unrelated page ${page + 1}.`);
  const complete = vi.fn<QuireAiPageReadingRequest["model"]["complete"]>(async ({ prompt }) => ({ text:
    JSON.stringify(passages(prompt).some(({ page }) => page === 2053) ? { answer: quote, citations: [{ page: 2053, quote }] }
      : { answer: "", citations: [] })
  }));
  const result = await readQuireAiPages({ mode: "question", question: "仅根据最后一页，备用钥匙在哪里？", pages: 2053,
    signal: new AbortController().signal, readPage, model: { complete } });
  expect(complete).toHaveBeenCalledTimes(1);
  expect(readPage.mock.calls).toEqual([[2052]]);
  expect(passages(complete.mock.calls[0]![0].prompt)).toEqual([{ page: 2053, text: quote }]);
  expect(result).toMatchObject({ citations: [{ page: 2052, quote }], questionScope: { kind: "range", ranges: [{ first: 2052, last: 2052 }] } });
});

it("retrieves verifiable original evidence from the middle of a long page in a 2053-page file", async () => {
  const quote = "红 枫 栋的借 阅 证续期为 28 天。";
  const readPage = vi.fn(async (page: number) => page === 2050
    ? "This notice has multiple floors. ".repeat(110) + quote + " Other notes remain available. ".repeat(142)
    : `馆内一般管理说明。阅览证通用要求。物理页 ${page + 1}。`);
  const complete = vi.fn<QuireAiPageReadingRequest["model"]["complete"]>(async ({ prompt }) => {
    const evidence = passages(prompt);
    return { text: JSON.stringify(evidence.some(({ text }) => text.includes(quote))
      ? { answer: "28 天。", citations: [{ page: 2051, quote: "红枫栋的借阅证续期为 28 天" }] }
      : { answer: "", citations: [] }) };
  });
  const result = await readQuireAiPages({ mode: "question", question: "红枫栋的借阅证续期是多少天？", pages: 2053,
    signal: new AbortController().signal, readPage, model: { complete } });
  expect(readPage).toHaveBeenCalledTimes(2053);
  expect(complete).toHaveBeenCalledTimes(1);
  expect(passages(complete.mock.calls[0]![0].prompt).map(({ page }) => page)).toEqual([2051]);
  expect(result).toMatchObject({ answer: "28 天。", citations: [{ page: 2050, quote: quote.slice(0, -1) }],
    questionScope: { kind: "retrieval", pages: [2050] } });
});

it("does not read a different page when the specified physical range is out of bounds", async () => {
  const readPage = vi.fn(async () => "another page"), complete = vi.fn<QuireAiPageReadingRequest["model"]["complete"]>();
  await expect(readQuireAiPages({ mode: "question", question: "只看第 9 至 11 页", pages: 10, readPage,
    signal: new AbortController().signal, model: { complete } })).rejects.toThrow("共 10 页");
  expect(readPage).not.toHaveBeenCalled();
  expect(complete).not.toHaveBeenCalled();
});

it("reads all expressly selected pages once without sending earlier answer text from other pages", async () => {
  const readPage = vi.fn(async (page: number) => `Reference number ${page + 1}.`);
  const complete = vi.fn<QuireAiPageReadingRequest["model"]["complete"]>(async ({ prompt }) => {
    expect(prompt).not.toContain("old answer from outside this range");
    return { text: '{"answer":"Reference numbers","citations":[{"page":3,"quote":"Reference number 3"}]}' };
  });
  const result = await readQuireAiPages({ mode: "question", question: "只看第 3、5 页和第 7 至 8 页，告诉我编号。", pages: 64,
    conversation: [{ question: "An earlier inquiry", answer: "old answer from outside this range" }],
    readPage, signal: new AbortController().signal, model: { complete } });
  expect(readPage.mock.calls.flat()).toEqual([2, 4, 6, 7]);
  expect(complete).toHaveBeenCalledTimes(1);
  expect(result.questionScope).toEqual({ kind: "range", ranges: [{ first: 2, last: 2 }, { first: 4, last: 4 }, { first: 6, last: 7 }] });
});

it("honors explicit limits around picked page mentions without restricting ordinary references", () => {
  expect(explicitQuestionRange("只看 @第 3 页 和 @第 6 页，比较编号", 20)).toEqual([{ first: 2, last: 2 }, { first: 5, last: 5 }]);
  expect(explicitQuestionRange("Only read @Page 7 and @Page 9.", 20)).toEqual([{ first: 6, last: 6 }, { first: 8, last: 8 }]);
  expect(explicitQuestionRange("Compare @Page 7 to the entire report", 20)).toBeUndefined();
});

it("keeps ordered whole-document analysis for a reader who asks to compare every chapter", async () => {
  const readPage = vi.fn(async (page: number) => page < 63 ? "General procedure." : "Fixture Harborlight changes in the final chapter.");
  const complete = vi.fn<QuireAiPageReadingRequest["model"]["complete"]>(async ({ prompt }) => {
    const page = passages(prompt)[0]!;
    return { text: JSON.stringify({ answer: page.text, citations: [{ page: page.page, quote: page.text }] }) };
  });
  const result = await readQuireAiPages({ mode: "question", question: "Check each chapter for changes to Fixture Harborlight.", pages: 64,
    readPage, signal: new AbortController().signal, model: { complete } });
  expect(complete.mock.calls.map(([request]) => passages(request.prompt)[0]?.page)).toEqual([1, 17, 33, 49]);
  expect(readPage).toHaveBeenCalledTimes(64);
  expect(result.questionScope).toBeUndefined();
});

it("can stop scanning local pages before requesting any completion", async () => {
  const controller = new AbortController();
  const readPage = vi.fn(async (page: number) => {
    if (page === 12) controller.abort();
    return "Ordinary page text.";
  });
  const complete = vi.fn<QuireAiPageReadingRequest["model"]["complete"]>();
  await expect(readQuireAiPages({ mode: "question", question: "Where is the spare key?", pages: 2053,
    readPage, signal: controller.signal, model: { complete } })).rejects.toMatchObject({ name: "AbortError" });
  expect(readPage).toHaveBeenCalledTimes(13);
  expect(complete).not.toHaveBeenCalled();
});
