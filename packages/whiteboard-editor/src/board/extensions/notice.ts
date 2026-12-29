import { noticeBackground, observeNoticeVisibility, type EditorNoticeSource } from "@quirekit/editor-ui/workspace";
import type { Board } from "../session";

/**
 * Shows one non-interactive notice for all installed services that require it.
 * A service may be installed through multiple tools. Subscribe once per shared decision
 * and keep the notice outside the drawing surface so it never becomes saved content.
 * @param board - Mounted workspace owning subscriptions and transient DOM.
 */
export function mountWorkspaceNotice(board: Board): void {
  const sources = new Set<EditorNoticeSource>();
  for (const [name, value] of board.registry.addServices) {
    if (!name.startsWith("notice.")) continue;
    if (typeof Reflect.get(value, "read") !== "function" || typeof Reflect.get(value, "subscribe") !== "function")
      throw new Error("Invalid workspace notice: " + name);
    sources.add(value as EditorNoticeSource);
  }
  if (!sources.size) return;
  const visible = new Set<EditorNoticeSource>();
  const layer = board.owner.createElement("div");
  layer.className = "qk-board-notice";
  layer.setAttribute("aria-hidden", "true");
  layer.style.backgroundImage = noticeBackground(board.t("QuireKit 开发版", "QuireKit Developer Edition"));
  for (const source of sources) {
    const stop = observeNoticeVisibility(source, show => {
      if (show) visible.add(source);
      else visible.delete(source);
      if (visible.size && !layer.parentNode) board.root.append(layer);
      else if (!visible.size) layer.remove();
    });
    board.lifetime.signal.addEventListener("abort", stop, { once: true });
  }
}
