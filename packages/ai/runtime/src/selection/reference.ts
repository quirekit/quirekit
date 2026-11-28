import type { QuireDocumentSelectionReference, QuireDocumentSelectionSource } from "../document-sdk/types";
import type { QuireDocumentToolSelection } from "../document-tools";

const previewLimit = 160;

/**
 * Projects the live range without building a document view or reading beyond the preview.
 * @param range - Current ordered editor coordinates.
 * @param version - Identity that changes when the underlying text changes.
 * @param slice - Plain text between two editor positions.
 * @param observe - Subscribes to accepted editor states only while a consumer is listening.
 * @returns A selection feed whose value is stable across unrelated events.
 */
export function createSelectionReferenceSource(range: () => QuireDocumentToolSelection, version: () => unknown,
  slice: (from: number, to: number) => string, observe: (listener: () => void) => () => void): QuireDocumentSelectionSource {
  let cached: QuireDocumentSelectionReference | null = null;
  let lastVersion: unknown;
  /** @returns The latest bounded excerpt, reusing the previous one whenever it still matches. */
  function read(): QuireDocumentSelectionReference | null {
    const { from, to } = range();
    if (from === to) { lastVersion = undefined; cached = null; return null; }
    const currentVersion = version();
    const sameRange = cached?.from === from && cached.to === to;
    if (sameRange && currentVersion === lastVersion) return cached;
    const end = Math.min(to, from + previewLimit);
    const prefix = slice(from, end).replace(/\s+/gu, " ").trim();
    const excerpt = end === to ? prefix : prefix.replace(/[\uD800-\uDBFF]$/u, "") + "…";
    if (!sameRange || cached?.excerpt !== excerpt) cached = { from, to, excerpt };
    lastVersion = currentVersion;
    return cached;
  }
  return {
    read,
    subscribe(listener) {
      let previous = read();
      return observe(() => {
        const next = read();
        if (next === previous) return;
        previous = next;
        listener();
      });
    }
  };
}
