import { applyStyle as modify, targets } from "../model/styles";
import { sticky } from "../model/objects";
import type { Board } from "../session";
import type { WhiteboardFormat } from "../types";
import { button, node } from "./dom";

/** @param board - Current work surface. @param bar - Host for the component slots. @param colors - Outlets for the shared pickers. */
export function colorControls(board: Board, bar: HTMLElement, colors: WhiteboardFormat[]): void {
  const selection = targets(board),
    item = selection[0],
    pen = board.tool === "freedraw";
  const fill = item && ["ellipse", "rectangle", "diamond"].includes(item.type);
  const current = board.selected,
    scene = board.scene;
  const t = board.t.bind(board);
  /** @param icon - Color accent glyph. @param label - Purpose of the color. @param color - Current source value. @param resetLabel - Meaning of the reset command. @param apply - Single history action. */
  function add(icon: string, label: string, color: string, resetLabel: string, apply: (value: string) => void): void {
    /** @param value - Color selected in the shared picker. */
    function commit(value: string): void {
      if (
        !bar.isConnected ||
        board.selected.size !== current.size ||
        [...current].some(id => !board.selected.has(id)) ||
        (current.size > 0 && board.scene !== scene) ||
        board.readOnly ||
        board.dragging ||
        color === value
      )
        return;
      apply(value);
    }
    if (board.options.onControls) colors.push({ kind: "color", icon, label, color, resetLabel, commit });
    else {
      const target = node(board, "span", "qk-board-slot qk-board-paint");
      bar.append(target);
      const native = node(board, "input");
      native.type = "color";
      native.setAttribute("aria-label", label);
      native.value = color === "transparent" ? "#ffffff" : color;
      native.onchange = () => commit(native.value);
      target.append(native);
      if (resetLabel) target.append(button(board, resetLabel, "close", () => commit("transparent")));
    }
  }
  if (fill) {
    add("fillColor", t("填充", "Fill"), String(item.backgroundColor ?? "transparent"), t("无填充", "No fill"), color => {
      modify(board, e => (e.containerId || (sticky(item) && !sticky(e)) ? e : { ...e, backgroundColor: color }));
    });
    if (!sticky(item))
      add("outlineColor", t("边框", "Border"), String(item.strokeColor), t("无边框", "No border"), color => {
        modify(board, e => (e.containerId ? e : { ...e, strokeColor: color }));
      });
  }
  const text = selection.find(e => e.type === "text");
  const line = text && selection.find(e => e.type === "line" || e.type === "arrow");
  if (line) {
    add("outlineColor", t("线条颜色","Ink"),String(line.strokeColor),"",color=>{
      modify(board,e=>e.type==="line"||e.type==="arrow"?{...e,strokeColor:color}:e);
    });
  }
  if (text || !fill) {
    add(
      text ? "textColor" : "outlineColor",
      text ? t("文字颜色", "Text color") : t("线条颜色", "Ink"),
      String(pen ? board.nib.color : (text ?? item)?.strokeColor ?? "#263750"),
      "",
      color => {
        if (pen) {
          board.nib.color = color;
          board.refresh();
        } else modify(board, e => (text && e.type !== "text" ? e : { ...e, strokeColor: color }));
      }
    );
  }
}
