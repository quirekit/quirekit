import { whiteboardWebAddress } from "@quirekit/whiteboard";
import { updateScene } from "../../model/scene";
import type { Board } from "../../session";
import type { Item } from "../../model/types";
import { promptFor } from "./prompt";

/** @param board - Active workspace. @param item - Link owner. */
export function openLink(board: Board, item: Item): void {
  const link = String(item.link ?? "");
  const address = whiteboardWebAddress(link);
  if (address) {
    board.win.open(address.href, "_blank", "noopener,noreferrer");
    return;
  }
  const id = link.replace(/^#(?:element=)?/, "");
  const match = board.scene.elements.find((entry) => entry.id === id && !entry.isDeleted);
  if (match) {
    if (!board.readOnly) board.select([id]);
    board.fit([match]);
  } else board.warn(board.t("链接已失效", "Link unavailable"));
}

/** @param board - Active workspace. @param item - Editable graphic. */
export function editLink(board: Board, item: Item): void {
  promptFor(board, board.t("对象链接", "Object link"), String(item.link ?? ""), false, (value) => {
    const id = value.replace(/^#(?:element=)?/, "");
    if (
      value &&
      !whiteboardWebAddress(value) &&
      !(value.startsWith("#") && board.scene.elements.some((e) => e.id === id && !e.isDeleted))
    )
      return board.t("输入完整网址或本页的对象链接", "Enter a web URL or an object link on this page.");
    if (!board.scene.elements.includes(item)) return board.t("对象已改变，请重新选择", "Select the updated object.");
    board.commit(updateScene(board.scene, [{ ...item, link: value || null }]));
    return;
  });
}
