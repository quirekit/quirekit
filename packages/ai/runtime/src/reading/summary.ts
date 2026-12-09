import { QuireDocumentSdkError } from "../document-sdk/error";
import type { QuireAiPageCitation, QuireAiPageRange, QuireAiPageReadingResult, QuireAiPageReadingSource, QuireAiPageSummarySection } from "./types";

/** Checks one fragment batch or a retry against the exact original text. */
type CompleteSummary = (excerpts: readonly QuireAiPageCitation[], repair: boolean) => Promise<QuireAiPageReadingResult>;

/** Work whose verified fragments wait for earlier physical pages to publish. */
interface SummaryJob {
  /** Sections that finished before this batch reached the front of the queue. */
  readonly buffered: QuireAiPageSummarySection[];
  /** The surfaced transport failure, if any. The promise itself always resolves. */
  readonly outcome: Promise<{ readonly error: unknown } | undefined>;
}

/** @param pages Zero-based physical pages of interest. @returns Ascending, inclusive page ranges. */
function pageRanges(pages: ReadonlySet<number>): QuireAiPageRange[] {
  const ranges: QuireAiPageRange[] = [];
  for (const page of [...pages].sort((a, b) => a - b)) {
    const last = ranges.at(-1);
    if (last && last.last + 1 === page) ranges[ranges.length - 1] = { first: last.first, last: page };
    else ranges.push({ first: page, last: page });
  }
  return ranges;
}

/** @param signal Lifetime of the captured reading request.
 * @param onSection Receives each verified section with its accumulated evidence.
 * @param concurrency Maximum number of batches after the first section that may run at the same time.
 * @returns A reader that keeps verified sections and coverage for the current summary request.
 */
export function createPageSummary(signal: AbortSignal, onSection: QuireAiPageReadingSource["onSummarySection"], concurrency: number) {
  const sections: QuireAiPageSummarySection[] = [];
  const citations = new Map<string, QuireAiPageCitation>();
  const unverified = new Set<number>();
  const withoutText = new Set<number>();
  const pending: SummaryJob[] = [];
  let started = false;
  let transportFailed = false;
  let rejected: QuireDocumentSdkError | undefined;

  /** @param section Verified section in physical page order. */
  function publish(section: QuireAiPageSummarySection): void {
    signal.throwIfAborted();
    sections.push(section);
    for (const cite of section.citations) citations.set(cite.page + "\n" + cite.quote, cite);
    onSection?.(section, [...citations.values()]);
  }

  /** @param fragments The captured excerpts of one physical page group.
   * @param complete Requests and verifies a completion against those excerpts.
   * @param verified Receives each section once its citations have been verified.
   */
  async function verify(fragments: readonly QuireAiPageCitation[], complete: CompleteSummary,
    verified: (section: QuireAiPageSummarySection) => void): Promise<void> {
    /** @param excerpts Captured source for one attempt.
     * @param repair Whether the model should correct an invalid response.
     * @returns Whether verification accepted the response.
     */
    async function accept(excerpts: readonly QuireAiPageCitation[], repair: boolean): Promise<boolean> {
      let result: QuireAiPageReadingResult;
      try {
        result = await complete(excerpts, repair);
        if (!result.answer) throw new QuireDocumentSdkError("invalid-response", "模型未返回可核验的摘要。");
      } catch (error) {
        if (!(error instanceof QuireDocumentSdkError) || error.code !== "invalid-response") throw error;
        rejected = error;
        return false;
      }
      // Only publish verified evidence while the original request still owns it.
      signal.throwIfAborted();
      const pages = excerpts.map(({ page }) => page);
      verified({ first: Math.min(...pages), last: Math.max(...pages), answer: result.answer, citations: result.citations });
      return true;
    }

    // Try the same evidence once before dividing it. Only invalid model output
    // enters this recovery path, while transport errors and cancellation propagate.
    if (await accept(fragments, false) || await accept(fragments, true)) return;

    // Split once at a physical page boundary. Each smaller group can succeed
    // on its own and keeps the original page text for citation verification.
    const ordered = [...fragments].sort((a, b) => a.page - b.page);
    const first = ordered[0]!.page, last = ordered.at(-1)!.page;
    const midpoint = first + Math.ceil((last - first) / 2);
    const split = ordered.findIndex(({ page }) => page >= midpoint);
    if (split <= 0) {
      unverified.add(first);
      return;
    }
    for (const group of [ordered.slice(0, split), ordered.slice(split)]) {
      if (await accept(group, true)) continue;
      for (const { page } of group) unverified.add(page);
    }
  }

  /** Releases the oldest completed batch and publishes any early results from its successor. */
  async function consume(): Promise<void> {
    const failure = await pending[0]!.outcome;
    signal.throwIfAborted();
    if (failure) throw failure.error;
    pending.shift();
    for (const section of pending[0]?.buffered.splice(0) ?? []) publish(section);
  }

  /** Finishes the submitted batches in physical order, including those before a failure. */
  async function drain(): Promise<void> {
    while (pending.length) await consume();
  }

  /** @param fragments Original evidence for one batch. @param complete Requests and verifies one completion. */
  async function add(fragments: readonly QuireAiPageCitation[], complete: CompleteSummary): Promise<void> {
    if (!started || concurrency === 1) {
      // A short first batch gives the reader a result before filling the larger pipeline.
      started = true;
      await verify(fragments, complete, publish);
      return;
    }

    if (transportFailed) await drain();
    // Only the oldest batch may publish directly. Later completions retain
    // their verified sections until the preceding physical pages finish.
    const buffered: QuireAiPageSummarySection[] = [];
    const outcome = verify(fragments, complete, section => {
      if (pending[0]?.buffered === buffered) publish(section);
      else buffered.push(section);
    }).then(() => undefined, (error: unknown) => {
      transportFailed = true;
      return { error };
    });
    pending.push({ buffered, outcome });
    if (pending.length >= concurrency) await consume();
    if (transportFailed) await drain();
  }

  /** @param page Physical page from which no readable text was available. */
  function skip(page: number): void { withoutText.add(page); }

  /** @returns The complete set of accepted summaries, citations and gaps in coverage. */
  async function finish(): Promise<QuireAiPageReadingResult> {
    await drain();
    signal.throwIfAborted();
    if (!sections.length) {
      if (rejected) throw rejected;
      return { answer: "", citations: [] };
    }
    return { answer: sections.map(section => section.answer).join("\n\n"), citations: [...citations.values()],
      summary: { sections, unverified: pageRanges(unverified), ...(withoutText.size && { withoutText: pageRanges(withoutText) }) } };
  }

  return { add, skip, finish };
}
