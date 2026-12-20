import type { EditorNoticeSource } from "./types";

/**
 * Builds a repeating notice tile with the localized copy as plain SVG text.
 * @param label - Text supplied by the product.
 * @returns A CSS background image.
 */
export function noticeBackground(label: string): string {
  const text = label.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const tile = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200">'
    + '<text x="160" y="100" text-anchor="middle" dominant-baseline="middle" transform="rotate(-24 160 100)"'
    + ' font-family="system-ui, sans-serif" font-size="18" font-weight="600" fill="#787878" fill-opacity="0.2">'
    + text + "</text></svg>";
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(tile)}")`;
}

/**
 * Tracks just the most recent visibility decision for one mounted notice.
 * @param source - Product decision and change notifications.
 * @param publish - Updates the rendered notice.
 * @returns Idempotent cleanup that also invalidates outstanding reads.
 */
export function observeNoticeVisibility(source: EditorNoticeSource, publish: (visible: boolean) => void): () => void {
  let generation = 0;
  let disposed = false;
  /** An earlier check may finish after the next key change. */
  async function refresh(): Promise<void> {
    if (disposed) return;
    const current = ++generation;
    const visible = await source.read();
    if (!disposed && current === generation) publish(visible);
  }
  const unsubscribe = source.subscribe(refresh);
  void refresh();
  return () => {
    if (disposed) return;
    disposed = true;
    unsubscribe();
  };
}
