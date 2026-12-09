import { describe, expect, it, vi } from "vitest";
import { decodePageReading } from "./decode";
import { readQuireAiPages } from "./generate";
import type { QuireAiPageReadingRequest } from "./types";

describe("original page evidence", () => {
  it("rejects a real quote on the wrong page and a quotation invented by the model", () => {
    const evidence = [{ page: 0, quote: "A loan lasts four weeks." }];
    for (const [page, quote] of [
      [2, "four weeks"],
      [1, "three weeks"]
    ] as const)
      expect(() =>
        decodePageReading(JSON.stringify({ answer: "Loan period", citations: [{ page, quote }] }), evidence, false)
      ).toThrow();
    expect(() => decodePageReading('{"answer":"Loan period","citations":[]}', evidence, false)).toThrow();
    expect(decodePageReading('{"answer":"","citations":[]}', evidence, false)).toEqual({ answer: "", citations: [] });
  });

  it("keeps the middle of long pages and only carries verified citations into the next completion", async () => {
    const marker = "distinctive evidence",
      repeated = "x".repeat(12000);
    const readPage = vi.fn(async (page: number) => (page ? "" : repeated + " " + marker + " " + repeated));
    const calls: string[] = [];
    const result = await readQuireAiPages({
      mode: "question",
      question: "What is distinctive?",
      pages: 2,
      readPage,
      signal: new AbortController().signal,
      model: {
        complete: async request => {
          const batch = JSON.parse(request.prompt);
          for (const p of batch.pages) {
            expect(p.text.length).toBeLessThanOrEqual(12000);
            calls.push(p.text);
          }
          const known = batch.pages.some((p: { text: string }) => p.text.includes(marker)) || batch.previous;
          return {
            text: JSON.stringify(
              known ? { answer: marker, citations: [{ page: 1, quote: marker }] } : { answer: "", citations: [] }
            )
          };
        }
      }
    });
    expect(calls.join(" ")).toContain(marker);
    expect(readPage.mock.calls).toEqual([[0], [1]]);
    expect(result.citations).toEqual([{ page: 0, quote: marker }]);
  });

  it("returns the source spelling of a Chinese quotation after validating its inter-character spacing", () => {
    const evidence = [{ page: 3, quote: "编号 ABC 01， 图 书 归 还处在一楼。" }];
    expect(decodePageReading('{"answer":"归还处在一楼","citations":[{"page":4,"quote":"图书归还处在一楼"}]}',
      evidence, false)).toEqual({ answer: "归还处在一楼", citations: [{ page: 3, quote: "图 书 归 还处在一楼" }] });
    expect(() => decodePageReading('{"answer":"编号","citations":[{"page":4,"quote":"ABC01"}]}', evidence, false)).toThrow();
  });

  it("repairs a malformed summary with the same bounded evidence and rejects a second invalid answer", async () => {
    const quote = "The annex lists the opening hours.";
    const readPage = vi.fn(async () => quote);
    const invalid = { text: '{"answer":"Annex","citations":[{"page":2,"quote":"opening hours"}]}' };
    const valid = { text: '{"answer":"The annex lists opening hours.","citations":[{"page":1,"quote":"opening hours"}]}' };
    const onSummarySection = vi.fn();
    const complete = vi.fn<QuireAiPageReadingRequest["model"]["complete"]>().mockResolvedValueOnce(invalid).mockResolvedValueOnce(valid);
    const request = { mode: "summary" as const, pages: 1, readPage, onSummarySection, signal: new AbortController().signal, model: { complete } };
    await expect(readQuireAiPages(request)).resolves.toEqual({
      answer: "The annex lists opening hours.", citations: [{ page: 0, quote: "opening hours" }],
      summary: { sections: [{ first: 0, last: 0, answer: "The annex lists opening hours.",
        citations: [{ page: 0, quote: "opening hours" }] }], unverified: [] }
    });
    expect(readPage).toHaveBeenCalledTimes(1);
    expect(complete).toHaveBeenCalledTimes(2);
    expect(complete.mock.calls[0]?.[0].prompt).toBe(complete.mock.calls[1]?.[0].prompt);
    expect(onSummarySection).toHaveBeenCalledExactlyOnceWith(
      { first: 0, last: 0, answer: "The annex lists opening hours.", citations: [{ page: 0, quote: "opening hours" }] },
      [{ page: 0, quote: "opening hours" }]
    );
    complete.mockReset().mockResolvedValue(invalid);
    await expect(readQuireAiPages(request)).rejects.toMatchObject({ code: "invalid-response" });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(onSummarySection).toHaveBeenCalledOnce();
  });

  it.each([false, true])("keeps every verified summary section and reports an unverified batch (%s)", async failMiddle => {
    const readPage = vi.fn(async (page: number) => `Source for physical page ${page + 1}.`);
    const requests: number[] = [];
    const onSummarySection = vi.fn<NonNullable<QuireAiPageReadingRequest["onSummarySection"]>>();
    const result = await readQuireAiPages({
      mode: "summary", pages: 33, readPage, onSummarySection, signal: new AbortController().signal,
      model: {
        async complete(request) {
          const batch = JSON.parse(request.prompt), first = batch.pages[0];
          requests.push(first.page);
          const page = failMiddle && first.page >= 17 && first.page <= 32 ? 1 : first.page;
          return { text: JSON.stringify({ answer: `Summary beginning at page ${first.page}.`,
            citations: [{ page, quote: first.text }] }) };
        }
      }
    });
    const starts = failMiddle ? [1, 33] : [1, 17, 33];
    expect(result.answer).toBe(starts.map(page => `Summary beginning at page ${page}.`).join("\n\n"));
    expect(result.citations.map(cite => cite.page + 1)).toEqual(starts);
    expect(onSummarySection.mock.calls.map(([section]) => section)).toEqual(result.summary?.sections);
    expect(onSummarySection.mock.calls.map(([, citations]) => citations.map(cite => cite.page + 1)))
      .toEqual(starts.map((_, index) => starts.slice(0, index + 1)));
    expect(result.summary?.sections.map(section => [section.first, section.last])).toEqual(
      failMiddle ? [[0, 15], [32, 32]] : [[0, 15], [16, 31], [32, 32]]);
    expect(result.summary?.unverified).toEqual(failMiddle ? [{ first: 16, last: 31 }] : []);
    expect(requests).toEqual(failMiddle ? [1, 17, 17, 17, 25, 33] : [1, 17, 33]);
    expect(readPage.mock.calls.map(([page]) => page)).toEqual(Array.from({ length: 33 }, (_, page) => page));
  });

  it.each([false, true])("recovers smaller page groups after two empty replies (%s)", async failSecondHalf => {
    const readPage = vi.fn(async (page: number) => `Source for physical page ${page + 1}.`);
    const attempts: number[][] = [];
    const result = await readQuireAiPages({
      mode: "summary", pages: 31, readPage, signal: new AbortController().signal,
      model: {
        async complete({ prompt }) {
          const batch: { documentPages: number; pages: { page: number; text: string }[] } = JSON.parse(prompt);
          const first = batch.pages[0]!;
          expect(batch.documentPages).toBe(31);
          attempts.push(batch.pages.map(({ page }) => page));
          if (first.page === 17 && batch.pages.length === 15) {
            return { text: attempts.length === 2 ? "" : '{"answer":"","citations":[]}' };
          }
          const page = failSecondHalf && first.page === 24 ? 23 : first.page;
          return { text: JSON.stringify({ answer: first.text, citations: [{ page, quote: first.text }] }) };
        }
      }
    });
    expect(attempts.map(pages => [pages[0], pages.at(-1)])).toEqual([
      [1, 16], [17, 31], [17, 31], [17, 23], [24, 31]
    ]);
    expect([...attempts[3]!, ...attempts[4]!]).toEqual(attempts[1]);
    expect(readPage.mock.calls.flat()).toEqual(Array.from({ length: 31 }, (_, page) => page));
    expect(result.citations.map(({ page }) => page + 1)).toEqual(failSecondHalf ? [1, 17] : [1, 17, 24]);
    expect(result.summary?.unverified).toEqual(failSecondHalf ? [{ first: 23, last: 30 }] : []);
    expect(result.summary?.sections.map(({ first, last }) => [first + 1, last + 1])).toEqual(
      failSecondHalf ? [[1, 16], [17, 23]] : [[1, 16], [17, 23], [24, 31]]
    );
  });

  it("skips model calls when a document has no extractable text", async () => {
    const complete = vi.fn<QuireAiPageReadingRequest["model"]["complete"]>();
    await expect(readQuireAiPages({
      mode: "summary", pages: 2, readPage: async () => " \n", signal: new AbortController().signal, model: { complete }
    })).resolves.toEqual({ answer: "", citations: [] });
    expect(complete).not.toHaveBeenCalled();
  });

  it("reads only the selected quote and honors cancellation after completion", async () => {
    const readPage = vi.fn(async () => "Should not be read"),
      controller = new AbortController();
    const request = {
      mode: "explain" as const,
      pages: 10,
      selection: [{ page: 3, quote: "one chosen sentence" }],
      readPage,
      signal: controller.signal,
      model: {
        complete: async () => {
          controller.abort();
          return { text: "unusable" };
        }
      }
    };
    await expect(readQuireAiPages(request)).rejects.toThrow();
    expect(readPage).not.toHaveBeenCalled();
  });

  it("cancels a summary after an earlier section has been verified", async () => {
    const controller = new AbortController();
    const onSummarySection = vi.fn();
    const citations = [{ page: 0, quote: "Page one" }];
    const complete = vi.fn<QuireAiPageReadingRequest["model"]["complete"]>()
      .mockResolvedValueOnce({ text: '{"answer":"First section","citations":[{"page":1,"quote":"Page one"}]}' })
      .mockImplementationOnce(async () => {
        expect(onSummarySection).toHaveBeenCalledExactlyOnceWith({ first: 0, last: 15, answer: "First section", citations }, citations);
        controller.abort();
        return { text: '{"answer":"Late section","citations":[{"page":17,"quote":"Page one"}]}' };
      });
    await expect(readQuireAiPages({
      mode: "summary", pages: 17, readPage: async () => "Page one", onSummarySection, signal: controller.signal, model: { complete }
    })).rejects.toMatchObject({ name: "AbortError" });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(onSummarySection).toHaveBeenCalledOnce();
  });

  it("carries a reader's rewrite request separately from the original evidence", async () => {
    const quote = "Members may borrow books for four weeks.";
    const guidance = "Make the loan duration explicit in two sentences.";
    const readPage = vi.fn(async () => "Other page data");
    const result = await readQuireAiPages({
      pages: 4,
      mode: "rewrite",
      rewriteInstruction: " " + guidance + " ",
      selection: [{ page: 2, quote }],
      readPage,
      signal: new AbortController().signal,
      model: {
        complete: async request => {
          expect(JSON.parse(request.prompt)).toEqual({
            mode: "rewrite", rewriteInstruction: guidance, pages: [{ page: 3, text: quote }]
          });
          return { text: JSON.stringify({
            answer: "Clarity edit.", citations: [{ page: 3, quote: "four weeks" }],
            replacement: "Library members may borrow books. The loan period is four weeks."
          }) };
        }
      }
    });
    expect(result.citations).toEqual([{ page: 2, quote: "four weeks" }]);
    expect(result.replacement).toContain("four weeks");
    expect(readPage).not.toHaveBeenCalled();
  });

  it("generates one append-only suggestion from all bounded selected excerpts, without reading other text", async () => {
    const selection = Array.from({ length: 18 }, (_, page) => ({ page, quote: `Selected excerpt ${page + 1}.` }));
    const readPage = vi.fn(async () => "Unselected text");
    const complete = vi.fn<QuireAiPageReadingRequest["model"]["complete"]>(async request => {
      expect(JSON.parse(request.prompt)).toEqual({
        mode: "continue", continuationInstruction: "Add one sentence.",
        pages: selection.map(({ page, quote }) => ({ page: page + 1, text: quote }))
      });
      return { text: JSON.stringify({
        answer: "Continuation of the final excerpt.", continuation: " Keep the source nearby.",
        citations: [{ page: 18, quote: "Selected excerpt 18." }]
      }) };
    });
    const request = {
      mode: "continue" as const, pages: 20, selection, continuationInstruction: " Add one sentence. ",
      readPage, signal: new AbortController().signal, model: { complete }
    };
    await expect(readQuireAiPages(request)).resolves.toEqual({
      answer: "Continuation of the final excerpt.", continuation: " Keep the source nearby.",
      citations: [{ page: 17, quote: "Selected excerpt 18." }]
    });
    expect(readPage).not.toHaveBeenCalled();
    expect(complete).toHaveBeenCalledTimes(1);

    complete.mockResolvedValue({ text: JSON.stringify({
      answer: "A rewrite is a different operation.", replacement: "Different original text",
      citations: [{ page: 18, quote: "Selected excerpt 18." }]
    }) });
    await expect(readQuireAiPages(request)).rejects.toMatchObject({ code: "invalid-response" });
    expect(complete).toHaveBeenCalledTimes(3);
    expect(complete.mock.calls[1]?.[0].prompt).toBe(complete.mock.calls[2]?.[0].prompt);
  });
});
