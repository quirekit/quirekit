import { outgoing } from "./exchange/scene";
import { downloadWhiteboardFile } from "../../ui/download";
import { scopedScene } from "../model/subset";
import { renderer } from "../render/snapshot";
import { vectorScene } from "../render/svg/export";
import type { Board } from "../session";

/** @param board - Active workspace. @param format - Static interchange or clipboard target. @param selected - Limit export to the current selection. */
export async function staticOutput(board: Board, format: "svg" | "copySVG" | "copyPNG", selected: boolean): Promise<void> {
  const owner = board.owner;
  try {
    const scene = scopedScene(board.scene, selected ? board.selection : undefined);
    const navigator = board.win.navigator;
    if (format !== "svg" && (!navigator.clipboard?.write || typeof ClipboardItem === "undefined")) throw new Error("clipboard");
    if (format === "copyPNG") {
      // Leave clipboard permission inside the user gesture, including Safari's deferred encoding path.
      const png = renderer(owner, board.registry.addInkRenderers)(scene).then(async (result) => (await fetch(result.preview.dataUrl)).blob());
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
    } else if (format === "copySVG") {
      const source = vectorScene(owner, scene, board.registry.addInkRenderers).then((data) => new Blob([data], { type: "text/plain" }));
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": source })]);
    } else {
      const markup = await vectorScene(owner, scene, board.registry.addInkRenderers);
      downloadWhiteboardFile(
        owner,
        new Blob([markup], { type: "image/svg+xml" }),
        board.t(selected ? "白板选区" : "白板", selected ? "Selection" : "Whiteboard") + ".svg"
      );
    }
  } catch {
    board.warn(
      format === "svg"
        ? board.t("无法导出 SVG", "Could not export SVG")
        : board.t("无法复制，请检查剪贴板权限", "Check clipboard access to copy.")
    );
  }
}

/** @param board - Current drawing. @param format - Editable image container.
 * @param selected - Embed only the selected objects, dropping unused files and private page records.
 */
export async function editableOutput(board: Board, format: "PNG" | "SVG", selected: boolean): Promise<void> {
  const scene = scopedScene(board.scene, selected ? board.selection : undefined);
  try {
    const { packed, editableSvg } = await import("./exchange/metadata");
    const payload = packed(outgoing(scene));
    let file: Blob;
    if (format === "PNG") {
      const { editablePng } = await import("./exchange/png");
      const { preview } = await renderer(board.owner, board.registry.addInkRenderers)(scene);
      file = editablePng(await (await fetch(preview.dataUrl)).blob(), payload);
    } else {
      file = new Blob([editableSvg(await vectorScene(board.owner, scene, board.registry.addInkRenderers), payload)], { type: "image/svg+xml" });
    }
    if (board.lifetime.signal.aborted) return;
    if (file.size > 16 * 1024 * 1024) {
      board.warn(board.t("图片超过 16 MB，请缩小选区", "Image exceeds 16 MB. Select fewer objects."));
      return;
    }
    downloadWhiteboardFile(board.owner, file, board.t("白板", "Board") + ".excalidraw." + format.toLowerCase());
  } catch {
    board.warn(board.t("无法导出可编辑图片", "Could not export editable image"));
  }
}
