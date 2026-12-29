import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import { flowEditorText } from "../../locale/resolve";
import type { FlowSearchState } from "./types";

export const emptyFlowSearch: FlowSearchState = { query: "", total: 0, items: [], error: "" };

/** @param state - Latest search publication. @param locale - Interface language. @returns Result count with any result cap. */
export function flowSearchHint({ query, total, items }: FlowSearchState, locale: string): string {
  if (!query.trim()) return flowEditorText(locale, "输入文字查找，按 Enter 定位首个结果");
  return flowEditorText(locale, total > items.length ? "找到 {count} 个图形，显示前 {shown} 个" : "找到 {count} 个图形",
    { count: total, shown: items.length });
}

/**
 * Subscribe only to batched text or structure changes. Geometry updates never search or remount the panel.
 * @param editor - Graph navigation owner.
 * @param publish - Display state for the open panel.
 * @returns Input, keyboard, result activation and cleanup handlers.
 */
export function createFlowSearch(editor: Pick<FlowchartEditor, "searchNodes" | "locateNode" | "subscribeSearch">,
  publish: (state: FlowSearchState) => void) {
  let state = emptyFlowSearch;
  /** @param query - Current text. @param error - Optional diagnostic from a stale result. */
  function refresh(query: string, error = ""): void {
    try {
      state = !query.trim() ? { ...emptyFlowSearch, query } : { ...editor.searchNodes(query), query, error };
    } catch (reason) {
      state = { ...emptyFlowSearch, query, error: reason instanceof Error ? reason.message : String(reason) };
    }
    publish(state);
  }
  /** @param id - Current result identity, revalidated by the adapter. */
  function locate(id: string): void {
    try {
      editor.locateNode(id);
      if (state.error) publish(state = { ...state, error: "" });
    } catch (reason) {
      refresh(state.query, reason instanceof Error ? reason.message : String(reason));
    }
  }
  return {
    /** @param text - New visible text from the search field. */
    query(text: string): void { if (text !== state.query) refresh(text); },
    locate,
    /** @param event - Native keyboard event. @param close - Panel dismissal restoring canvas ownership. */
    key(event: KeyboardEvent, close: () => void): void {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
      // Enter on an actual result or close button belongs to that button, never the first match.
      if (event.key === "Enter" && (event.target as Element | null)?.tagName === "INPUT" && state.items[0]) {
        event.preventDefault(); locate(state.items[0].id);
      }
    },
    dispose: editor.subscribeSearch(() => { if (state.query.trim()) refresh(state.query); }),
  };
}
