import { whiteboardWebAddress } from "@quirekit/whiteboard";
import { updateScene } from "../model/scene";
import type { Item, Scene } from "../model/types";
import type { Board } from "../session";
import { webWindow } from "./window";
import { button, node, panel } from "../ui/dom";

/** @param board - Workspace. @param item - Web frame. */
export function editAddress(board: Board, item: Item): void {
  if (board.readOnly || item.locked) return;
  const pane = panel(board, "address", board.t("嵌入网页", "Embed website"));
  const input = node(board, "input");
  input.type = "url";
  input.placeholder = "https://";
  input.value = String(item.link ?? "");
  input.setAttribute("aria-label", board.t("网页地址", "Website URL"));
  /** Apply only an absolute, credential-free web address. */
  function submit(): void {
    const link = input.value.trim();
    if (link && !whiteboardWebAddress(link)) {
      board.warn(board.t("请输入不含账号和密码的完整 HTTP 或 HTTPS 网址", "Use a complete HTTP or HTTPS URL without credentials."));
      return;
    }
    const current = board.scene.elements.find(e => e.id === item.id && !e.isDeleted);
    if (current && !current.locked && current.link !== (link || null))
      board.commit(updateScene(board.scene, [{ ...current, link: link || null }]));
    board.closePanel();
    board.root.focus({ preventScroll: true });
  }
  input.onkeydown = event => {
    if (event.key === "Enter" && !event.isComposing) submit();
  };
  pane.append(input, button(board, board.t("确认", "Apply"), "arrowUpRight", submit, true));
  input.focus();
  input.select();
}

/** @param board - Workspace. @returns Projection keyed by the source and its permission, independent of selection. */
export function websiteLayer(board: Board) {
  const live = new Map<string, ReturnType<typeof webWindow>>();
  return (scene: Scene) => {
    const stale = new Set(live.keys());
    for (const item of scene.elements) {
      if (item.isDeleted || item.type !== "embeddable") continue;
      const url = whiteboardWebAddress(item.link);
      const allowed = !board.readOnly && url?.protocol === "https:" && (!board.origins || board.origins.includes(url.origin));
      const active = board.tool === "selection" && board.selected.size === 1 && board.selected.has(item.id);
      const key = JSON.stringify([board.book.current.id, item.id, item.link, allowed, board.english]);
      let card = live.get(key);
      if (!card) {
        card = webWindow(board, key, url ?? undefined, allowed);
        live.set(key, card);
      }
      stale.delete(key);
      card.project(item, active);
    }
    for (const key of stale) {
      live.get(key)?.dispose();
      live.delete(key);
    }
  };
}
