import type { EditorUISearchResults, EditorUISearchPanelProps } from "./types";

/** Physical row size and maximum height also used by the two list renderers. */
export const searchRowHeight = 28, searchViewportHeight = 320;
const overscan = 6, radius = 12;

/** @param prefix - Optional product hooks. @param suffix - Element or result part.
 * @returns The shared classes followed by compatible product selectors.
 */
export function editorSearchPart(prefix?: string, suffix = "") {
  return "qk-editor-search" + suffix + (prefix ? " " + prefix + suffix : "");
}

/** @param prefix - Optional product identifier. @param index - Match index. @returns Accessible row id. */
export function editorSearchRowId(prefix: string | undefined, index: number) {
  return (prefix ?? "qk-editor-search") + "-result-" + index;
}

/** @param results - Indexed results for one version. @param top - Scroll offset in list coordinates.
 * @returns Only the visible snippets and a small scroll buffer.
 */
export function editorSearchRows(results: EditorUISearchResults, top: number) {
  const first = Math.max(0, Math.floor(top / searchRowHeight) - overscan);
  const last = Math.min(results.count, Math.ceil((top + searchViewportHeight) / searchRowHeight) + overscan);
  return Array.from({length:Math.max(0,last-first)}, (_, offset) =>
    ({index:first + offset, snippet:results.read(first + offset, radius)}));
}

/** @param viewport - Mounted results viewport. @param index - Current match.
 * @returns Scroll offset after bringing just the active row into view.
 */
export function revealEditorSearchRow(viewport: HTMLElement | null | undefined, index: number) {
  if (!viewport) return 0;
  if (index >= 0) {
    const top = index * searchRowHeight;
    if (top < viewport.scrollTop) viewport.scrollTop = top;
    else if (top + searchRowHeight > viewport.scrollTop + viewport.clientHeight)
      viewport.scrollTop = top + searchRowHeight - viewport.clientHeight;
  }
  return viewport.scrollTop;
}

/** @param props - Product-provided search availability. @returns Ordered visible options, including inactive whole-word matching. */
export function editorSearchOptions(props: Pick<EditorUISearchPanelProps, "state" | "labels" | "wholeWordAvailable"> & {
  ignoreWidthAvailable?: boolean | undefined; inSelectionAvailable?: boolean | undefined;
}) {
  return (["caseSensitive","wholeWord","ignoreWidth","inSelection"] as const)
    .filter(key => key === "ignoreWidth" ? props.ignoreWidthAvailable !== false : key !== "inSelection" || props.inSelectionAvailable)
    .map(key => {
      const disabled = key === "wholeWord" && !props.wholeWordAvailable;
      return {key, label:props.labels[key], checked:props.state[key] && !disabled, disabled};
    });
}

/** @param event - Query key. @returns The navigation command after composition has finished. */
export function editorSearchKey(event: KeyboardEvent) {
  if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  return event.shiftKey ? "previous" : "next";
}

/** @param labels - Current product copy. @returns Find and replace modes in display order. */
export function editorSearchModes(labels: Pick<EditorUISearchPanelProps["labels"], "find" | "replace">) {
  return [{value:"find",label:labels.find}, {value:"replace",label:labels.replace}];
}

/** @param editable - Current authoring permission. @param mode - Requested mode.
 * @returns A read-only host must never expose replacement operations. */
export function editorSearchMode(editable: boolean, mode: string | null | undefined) {
  return editable && mode === "replace" ? "replace" as const : "find" as const;
}
