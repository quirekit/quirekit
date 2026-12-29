import { arrange, units } from "../../model/arrange";
import { updateScene } from "../../model/scene";
import type { Board } from "../../session";
import type { WhiteboardFormat } from "../../types";
import { node } from "../dom";

/** @param board - Selection owner. @param bar - Host anchor. @param controls - Native toolbar items. */
export function arrangeControl(board: Board, bar: HTMLElement, controls: WhiteboardFormat[]): void {
  const selection = board.selection,
    n = units(selection, board.innerGroup).length;
  if (n < 2) return;
  const label = board.t("排列", "Arrange");
  const items = [
    ["menu", label],
    ["startX", board.t("左对齐", "Align left")],
    ["centerX", board.t("水平居中", "Center horizontally")],
    ["endX", board.t("右对齐", "Align right")],
    ["startY", board.t("顶端对齐", "Align top")],
    ["centerY", board.t("垂直居中", "Center vertically")],
    ["endY", board.t("底端对齐", "Align bottom")],
    ...(n < 3
      ? []
      : [
          ["spaceX", board.t("水平等距", "Space horizontally")],
          ["spaceY", board.t("垂直等距", "Space vertically")]
        ])
  ].map(([value, label]) => ({ label: label!, value: value! }));
  /** @param value - Menu operation. */
  function commit(value: string | null): void {
    if (!value || value === "menu" || !bar.isConnected || board.readOnly || board.selection.some((item) => item.locked)) return;
    board.commit(updateScene(board.scene, arrange(board.selection, value, board.innerGroup)));
  }
  if (board.options.onControls)
    controls.push({ kind: "select", items, label, value: "menu", width: board.english ? "106px" : "82px", commit });
  else {
    const select = node(board, "select");
    select.setAttribute("aria-label", label);
    for (const item of items) select.append(new Option(item.label, item.value));
    select.onchange = () => commit(select.value);
    bar.append(select);
  }
}
