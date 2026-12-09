import { expect, it, vi } from "vitest";
import { readQuireAiPages } from "./generate";
import type { QuireAiPageReadingRequest } from "./types";

/** One original page fragment passed to the completion port. */
interface Fragment {
  /** One-based physical page. */
  readonly page: number;
  /** Unicode text actually sent to the model. */
  readonly text: string;
}

/** @param prompt Reading prompt. @returns The supplied original fragments. */
function excerpts(prompt: string): readonly Fragment[] {
  return (JSON.parse(prompt) as { pages: readonly Fragment[] }).pages;
}

/** @param fragments Original evidence passed to the model. @returns A reply quoting the last excerpt. */
function grounded(fragments: readonly Fragment[]) {
  const last = fragments.at(-1)!;
  const quote = last.text.slice(0, 81).trim();
  return { text: JSON.stringify({ answer: `This section reports ${quote}`, citations: [{ page: last.page, quote }] }) };
}

it("reads every page once and fits short pages together after the first grounded section", async () => {
  const total = 2053;
  const blank = new Set([46, 47, 48]);
  const readPage = vi.fn(async (page: number) => blank.has(page) ? "\n " : `Maintenance entry ${page + 1}.`);
  const sent: number[][] = [];
  const lifetimes = new Set<AbortSignal>();
  const onSummarySection = vi.fn<NonNullable<QuireAiPageReadingRequest["onSummarySection"]>>();
  const result = await readQuireAiPages({ mode: "summary", pages: total, readPage, onSummarySection,
    signal: new AbortController().signal, model: {
      async complete({ prompt, signal }) {
        const source = excerpts(prompt);
        lifetimes.add(signal);
        sent.push(source.map(({ page }) => page));
        expect(source.reduce((size, page) => size + page.text.length, 0)).toBeLessThanOrEqual(12000);
        return grounded(source);
      }
    } });
  const physicalPages = Array.from({ length: total }, (_, page) => page);
  expect(readPage.mock.calls.flat()).toEqual(physicalPages);
  expect(sent.flat()).toEqual(physicalPages.filter(page => !blank.has(page)).map(page => page + 1));
  expect(sent).toHaveLength(23);
  expect(sent[0]).toHaveLength(16);
  expect(sent[1]).toHaveLength(96);
  expect([...lifetimes].every(signal => !signal.aborted)).toBe(true);
  expect(result.citations.at(-1)).toEqual({ page: 2052, quote: "Maintenance entry 2053." });
  expect(result.summary).toMatchObject({ withoutText: [{ first: 46, last: 48 }], unverified: [] });
  expect(onSummarySection.mock.calls.map(([section]) => section)).toEqual(result.summary?.sections);
});

it("retains verified earlier batches while retiring further model work after a transport failure", async () => {
  const outage = new Error("Model connection closed");
  const published: number[] = [];
  const calls: number[] = [];
  const pending: AbortSignal[] = [];
  let disconnect: () => void;
  await expect(readQuireAiPages({ mode: "summary", pages: 420, signal: new AbortController().signal,
    readPage: async page => `Example protocol ${page + 1}.`,
    onSummarySection(section) { published.push(section.first + 1); }, model: {
      async complete({ prompt, signal }) {
        const source = excerpts(prompt), first = source[0]!.page;
        calls.push(first);
        if (first === 113) return new Promise((_, reject) => { disconnect = () => reject(outage); });
        if (first === 209) {
          disconnect();
          pending.push(signal);
          return new Promise(resolve => {
            signal.addEventListener("abort", () => { resolve(grounded(source)); }, { once: true });
          });
        }
        return grounded(source);
      }
    } })).rejects.toBe(outage);
  expect(calls).toEqual([1, 17, 113, 209]);
  expect(pending).toHaveLength(1);
  expect(pending.every(signal => signal.aborted)).toBe(true);
  expect(published).toEqual([1, 17]);
});

it("keeps the entire original text of dense pages inside the per-request limit", async () => {
  const samples = Array.from({ length: 68 }, (_, page) => page === 14
    ? "Text containing 🗂 and 結果. ".repeat(1350).trim()
    : `Case ${page + 1}. ` + "Each line records the physical position. ".repeat(60).trim());
  const sent = new Map<number, string[]>();
  const result = await readQuireAiPages({ mode: "summary", pages: samples.length, signal: new AbortController().signal,
    readPage: async page => samples[page]!, model: {
      async complete({ prompt }) {
        const source = excerpts(prompt);
        expect(source.reduce((size, page) => size + page.text.length, 0)).toBeLessThanOrEqual(12000);
        for (const { page, text } of source) {
          expect(text).not.toMatch(/[\uD800-\uDFFF]/u);
          const fragments = sent.get(page) ?? [];
          fragments.push(text);
          sent.set(page, fragments);
        }
        return grounded(source);
      }
    } });
  expect(result.summary?.unverified).toEqual([]);
  expect(sent.size).toBe(samples.length);
  for (const [page, fragments] of sent) {
    expect(fragments.join("").replaceAll(" ", "")).toBe(samples[page - 1]!.replaceAll(" ", ""));
  }
  expect(sent.get(15)!.length).toBeGreaterThan(2);
});

it("overlaps up to three bounded checks and publishes verified chapters in physical order", async () => {
  const total = 315;
  let active = 0, peak = 0;
  const finished: number[] = [];
  const published: number[] = [];
  const result = await readQuireAiPages({ mode: "summary", pages: total, signal: new AbortController().signal,
    readPage: async page => `Example protocol ${page + 1}.`,
    onSummarySection(section) { published.push(section.first + 1); }, model: {
      async complete({ prompt }) {
        const source = excerpts(prompt), first = source[0]!.page;
        if (first > 1) expect(published[0]).toBe(1);
        peak = Math.max(peak, ++active);
        await new Promise<void>(resolve => { setTimeout(resolve, first === 17 ? 28 : 1); });
        active--;
        finished.push(first);
        return grounded(source);
      }
    } });
  expect(peak).toBe(3);
  expect(finished.indexOf(113)).toBeLessThan(finished.indexOf(17));
  expect(published).toEqual([1, 17, 113, 209, 305]);
  expect(result.citations.map(({ page }) => page + 1)).toEqual([16, 112, 208, 304, 315]);
});
