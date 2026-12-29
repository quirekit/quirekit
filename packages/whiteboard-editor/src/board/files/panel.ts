import type { Board } from "../session";
import { button, node } from "../ui/dom";
import type { WhiteboardFileReference, WhiteboardFileResolution, WhiteboardFileSource } from "./types";

/** @param board - Owner. @param content - Replaceable panel body. @param ref - Exact target. @param source - Current host. @param view - Authorized data. @param run - Explicit request. */
export function fileDetails(
  board: Board,
  content: HTMLElement,
  ref: WhiteboardFileReference,
  source: WhiteboardFileSource,
  view: WhiteboardFileResolution,
  run: (action: "resolve" | "open" | "edit") => void
): void {
  const t = board.t.bind(board);
  content.replaceChildren();
  if (view.status === "ready") {
    content.append(node(board, "strong", "", view.title));
    if (view.summary) content.append(node(board, "p", "", view.summary));
    const version = ref.version ? t("固定版本", "Pinned version") : t("当前版本", "Current version");
    content.append(node(board, "small", "", [ref.range, version + " " + view.revision].filter(Boolean).join(" · ")));
    if (source.open && view.canOpen) content.append(button(board, t("打开原件", "Open original"), "externalLink", () => run("open"), true));
    if (!board.readOnly && !ref.version && source.edit && view.canEdit)
      content.append(button(board, t("编辑原件", "Edit original"), "edit", () => run("edit"), true));
  } else {
    const message =
      view.status === "denied"
        ? t("无权查看这份文件", "Access denied")
        : view.status === "missing"
        ? t("找不到文件或所选范围", "File or range not found")
        : t("暂时无法预览这份文件", "Preview unavailable");
    content.append(node(board, "p", "", message));
  }
  content.append(button(board, t("刷新预览", "Refresh preview"), "refreshCw", () => run("resolve"), true));
}
