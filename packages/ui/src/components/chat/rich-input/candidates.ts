import type { QuireKitChatInputCandidate, QuireKitChatInputQuery, QuireKitChatInputToken, QuireKitChatRichInputProps } from "./types";
import { findChatInputQuery } from "./model";

/**
 * @param resolve - Feature-owned lookup.
 * @param onError - Report only failures for the latest query.
 * @param changed - Publish a new view after a visible state transition.
 * @returns Abortable lookup and keyboard navigation.
 */
export function createChatInputCandidates(resolve: QuireKitChatRichInputProps["resolveCandidates"],
  onError: (error: unknown) => void, changed: () => void) {
  let query: QuireKitChatInputQuery | null = null;
  let items: readonly QuireKitChatInputCandidate[] = [];
  let activeIndex = -1;
  let loading = false;
  let dismissed = "";
  let controller: AbortController | null = null;
  let generation = 0;

  /** Stable signature for one visible query.
   * @param value - Query to identify.
   * @returns Signature including range and search text.
   */
  function signature(value: QuireKitChatInputQuery | null): string {
    return value ? `${value.kind}:${value.from}:${value.to}:${value.search}` : '';
  }

  /** Stop stale work and discard the previous visible query. */
  function clear(): void {
    if (!query && !controller) return;
    controller?.abort(); controller = null; generation++;
    query = null; items = []; activeIndex = -1; loading = false;
    changed();
  }

  /** Resolve candidates for the caret, aborting prior and rejecting late replies.
   * @param text - Current literal text.
   * @param caret - Collapsed selection position, or null for a range.
   * @param tokens - Resolved references.
   */
  function refresh(text: string, caret: number | null, tokens: readonly QuireKitChatInputToken[]): void {
    const next = caret === null ? null : findChatInputQuery(text, caret, tokens);
    if (signature(next) === signature(query)) return;
    if (signature(next) !== dismissed) dismissed = '';
    clear();
    if (!next || signature(next) === dismissed) return;
    query = next;
    controller = new AbortController();
    const activeController = controller;
    const request = ++generation;
    loading = true;
    changed();
    Promise.resolve().then(() => activeController.signal.aborted ? [] : resolve(next, activeController.signal)).then(result => {
      if (request !== generation || controller?.signal.aborted) return;
      items = result;
      activeIndex = result.findIndex(item => !item.disabled);
      loading = false; changed();
    }).catch(error => {
      if (request === generation && !controller?.signal.aborted) {
        items = []; activeIndex = -1;
        loading = false; changed(); onError(error);
      }
    });
  }

  /** Hide the current query until its text or caret changes. */
  function dismiss(): void {
    dismissed = signature(query);
    clear();
  }

  /** Move through enabled options while focus stays in the input.
   * @param direction - Relative movement.
   */
  function move(direction: -1 | 1): void {
    if (!items.some(item => !item.disabled)) return;
    let index = activeIndex;
    for (let attempts = 0; attempts < items.length; attempts++) {
      index = (index + direction + items.length) % items.length;
      if (!items[index]?.disabled) { activeIndex = index; changed(); return; }
    }
  }

  /** @returns Immutable view of the current request and active candidate. */
  function snapshot() { return { query, items, activeIndex, active: items[activeIndex], loading }; }
  return { snapshot, refresh, clear, dismiss, move };
}
