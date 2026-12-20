import { expect, it, vi } from "vitest";
import { readQuireAiPages } from "./generate";

/** Fixed response fixture with exact quotes for the first and last physical pages in a batch. */
const excerpt = "Verified maintenance entry";
const sourceSuffix = "Remaining original page text available for the first reading pass only.";

/** @param pages Original batches recorded by the service. @param dense Fill enough verified sections to require reduction.
 * @returns A fixture response whose quotes are exact substrings of the given pages.
 */
function section(pages: readonly { page: number; text: string }[], dense = false) {
  const citations = pages.filter((_, index) => index === 0 || index === pages.length - 1)
    .map(({ page }) => ({ page, quote: excerpt + " " + page }));
  return { text: JSON.stringify({ answer: dense ? "Maintenance findings with separate locations. ".repeat(36) :
    "Maintenance findings.", citations }) };
}

it("combines all verified parts within the size bound and resolves themes to exact original quotes", async () => {
  const pages = 2053;
  const readPage = vi.fn(async (page: number) => excerpt + " " + (page + 1) + ". " + sourceSuffix);
  const onSummarySection = vi.fn();
  const batches: string[] = [];
  const result = await readQuireAiPages({
    mode: "summary", includeOverview: true, pages, readPage, onSummarySection, signal: new AbortController().signal,
    model: {
      async complete({ prompt }) {
        const input = JSON.parse(prompt);
        if (input.mode !== "summary-overview") return section(input.pages, true);
        expect(prompt.length).toBeLessThanOrEqual(16000);
        expect(prompt).not.toContain(sourceSuffix);
        expect(input.evidence.every((item: { page: number; quote: string }) => item.quote === excerpt + " " + item.page)).toBe(true);
        batches.push(input.scope);
        const first = input.evidence[0], last = input.evidence.at(-1);
        const topics = [
          { title: "Earlier record", text: first.quote, sources: [first.id] },
          { title: "Later record", text: last.quote, sources: [last.id] }
        ];
        return { text: JSON.stringify(input.scope === "document"
          ? { summary: { text: "Maintenance log of every site.", sources: [first.id, last.id] }, topics } : { topics }) };
      }
    }
  });
  expect(batches.filter(scope => scope === "group").length).toBeGreaterThan(1);
  expect(batches.at(-1)).toBe("document");
  expect(readPage).toHaveBeenCalledTimes(pages);
  expect(result.summary?.sections).toHaveLength(onSummarySection.mock.calls.length);
  expect(result.summary?.abstract).toEqual({ text: "Maintenance log of every site.",
    citations: [{ page: 0, quote: excerpt + " 1" }, { page: 2052, quote: excerpt + " 2053" }] });
  expect(result.summary?.overview).toEqual([
    { title: "Earlier record", text: excerpt + " 1", citations: [{ page: 0, quote: excerpt + " 1" }] },
    { title: "Later record", text: excerpt + " 2053", citations: [{ page: 2052, quote: excerpt + " 2053" }] }
  ]);
});

it("repairs an out-of-scope evidence identifier once and keeps every verified section if repair fails", async () => {
  const onSummarySection = vi.fn(), attempts = vi.fn();
  const result = await readQuireAiPages({
    mode: "summary", includeOverview: true, pages: 33, signal: new AbortController().signal, onSummarySection,
    readPage: async page => excerpt + " " + (page + 1) + ".",
    model: {
      async complete({ prompt }) {
        const input = JSON.parse(prompt);
        if (input.mode !== "summary-overview") return section(input.pages);
        attempts();
        return { text: JSON.stringify({ topics: [{ title: "Unknown", text: "Invented", sources: [9999] }] }) };
      }
    }
  });
  expect(attempts).toHaveBeenCalledTimes(2);
  expect(onSummarySection).toHaveBeenCalledTimes(3);
  expect(result.summary).toMatchObject({ overviewUnavailable: true, unverified: [] });
  expect(result.summary?.overview).toBeUndefined();
  expect(result.citations.at(-1)).toEqual({ page: 32, quote: excerpt + " 33" });
});

it("keeps all distinct original sources supporting a theme across several batches", async () => {
  const result = await readQuireAiPages({
    mode: "summary", includeOverview: true, pages: 33, signal: new AbortController().signal,
    readPage: async page => excerpt + " " + (page + 1) + ".",
    model: {
      async complete({ prompt }) {
        const input = JSON.parse(prompt);
        if (input.mode !== "summary-overview") return section(input.pages);
        return { text: JSON.stringify({ summary: { text: "Findings across the document.", sources: [1, 2, 3, 4, 5, 5] } }) };
      }
    }
  });
  expect(result.summary?.abstract?.citations.map(citation => citation.page + 1)).toEqual([1, 16, 17, 32, 33]);
  expect(result.summary?.overview).toEqual([]);
});

it("rejects a final reply that only lists themes without an overall summary", async () => {
  const result = await readQuireAiPages({
    mode: "summary", includeOverview: true, pages: 33, signal: new AbortController().signal,
    readPage: async page => excerpt + " " + (page + 1) + ".",
    model: {
      async complete({ prompt, system }) {
        const input = JSON.parse(prompt);
        if (input.mode !== "summary-overview") return section(input.pages);
        expect(system).toContain("two to four sentences");
        return { text: JSON.stringify({ topics: [{ title: "Part one", text: "Findings.", sources: [1] }] }) };
      }
    }
  });
  expect(result.summary).toMatchObject({ overviewUnavailable: true });
  expect(result.summary?.abstract).toBeUndefined();
});

it("ignores a late overview after cancellation while retaining already published sections", async () => {
  const captured = new AbortController(), published = vi.fn(), overviewRequest = vi.fn();
  await expect(readQuireAiPages({
    mode: "summary", includeOverview: true, pages: 17, signal: captured.signal, onSummarySection: published,
    readPage: async page => excerpt + " " + (page + 1) + ".",
    model: {
      async complete({ prompt, signal }) {
        const input = JSON.parse(prompt);
        if (input.mode !== "summary-overview") return section(input.pages);
        overviewRequest();
        captured.abort();
        expect(signal.aborted).toBe(true);
        return { text: JSON.stringify({ topics: [{ title: "Late summary", text: "Discarded", sources: [1] }] }) };
      }
    }
  })).rejects.toMatchObject({ name: "AbortError" });
  expect(overviewRequest).toHaveBeenCalledTimes(1);
  expect(published).toHaveBeenCalledTimes(2);
});
