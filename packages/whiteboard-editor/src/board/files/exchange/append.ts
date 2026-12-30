import { whiteboardMaximumBytes, whiteboardPageLimit } from "@quirekit/whiteboard";
import { validated } from "../../model/scene";
import type { Board } from "../../session";
import { node } from "../../ui/dom";
import { exchangeInput } from "./scene";

/**
 * @param board - Destination workspace. Opening a file and appending it are separate user choices.
 */
export function chooseWhiteboardPages(board: Board): void {
  const destination = board.book.state;
  const picker = node(board, "input");
  picker.type = "file";
  picker.accept = ".qboard,.excalidraw";
  picker.onchange = async () => {
    const file = picker.files?.[0];
    if (!file || board.lifetime.signal.aborted) return;
    const t = board.t.bind(board);
    if (file.size > whiteboardMaximumBytes) {
      board.warn(t("文件超过 16 MB", "File exceeds 16 MB."));
      return;
    }
    try {
      const scene = validated(await exchangeInput(board.owner, await file.text()));
      if (board.lifetime.signal.aborted) return;
      // A system picker may stay open while another tab edits the target.
      if (board.readOnly || board.fixedViewport || board.book.state !== destination ||
          board.dragging || board.composing || board.editing || board.panel) {
        board.warn(t("白板已改变，请重新选择文件", "The board changed. Choose the file again."));
        return;
      }
      if (destination.pages.length + 1 + (scene.quirekitPages?.rest.length ?? 0) > whiteboardPageLimit) {
        board.warn(t("合并后超过 100 页，未追加", "The combined board exceeds 100 pages. No pages added."));
        return;
      }
      board.clearWarning();
      board.transition(() => board.book.append(scene));
    } catch {
      if (!board.lifetime.signal.aborted)
        board.warn(t("无法追加，请选择有效的白板文件", "Choose a valid whiteboard file to append."));
    }
  };
  picker.click();
}
