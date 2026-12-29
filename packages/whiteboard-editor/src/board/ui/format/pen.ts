import { sizeControls } from "./size";
import { saveSettings } from "../../model/pen";
import type { Board } from "../../session";
import type { WhiteboardFormat, WhiteboardStyleGroup } from "../../types";
import { node } from "../dom";

/** @param board - Workspace receiving ink. @param bar - Trigger owning an open inspector.
 * @param controls - Native toolbar outlets.
 */
export function penControl(board: Board, bar: HTMLElement, controls: WhiteboardFormat[]): void {
  const pen = board.pen;
  const t = board.t.bind(board);
  const groups: WhiteboardStyleGroup[] = [];
  /** @param key - Preference name. @param label - Translated label. @param value - Current value.
   * @param options - Text choices, empty for sliders. @param change - Validated local change.
   */
  function row(key: string, label: string, value: string, options: string[], change: (value: number) => void): void {
    const items = options.map((text, i) => ({ value: String(i), label: text }));
    groups.push({
      key,
      label,
      items,
      value,
      control: key === "favorite" ? "action" : items.length ? "choice" : "slider",
      sample: () => {},
      commit: (raw) => {
        const n = Number(raw);
        if (
          !bar.isConnected ||
          board.readOnly ||
          board.dragging ||
          raw === null ||
          !Number.isInteger(n) ||
          n < 0 ||
          n >= (items.length || 101)
        )
          return;
        change(n);
        if (!saveSettings(board.win, pen)) board.warn(t("设置仅本次有效", "Settings apply to this session only."));
        bar.dataset.retain = "";
        try {
          board.styleVersion++;
          board.refresh();
        } finally {
          delete bar.dataset.retain;
        }
      }
    });
  }
  row(
    "penOnly",
    t("仅用笔书写", "Pen only"),
    pen.penOnly === null ? "0" : pen.penOnly ? "1" : "2",
    [t("自动", "Auto"), t("开", "On"), t("关", "Off")],
    (n) => {
      pen.penOnly = n === 0 ? null : n === 1;
    }
  );
  row("pressure", t("压感", "Pressure"), String(pen.pressure), [], (n) => {
    pen.pressure = n;
  });
  row("smoothing", t("防抖", "Stabilization"), String(pen.smoothing), [], (n) => {
    pen.smoothing = n;
  });
  const binary = [t("关", "Off"), t("开", "On")];
  row("tilt", t("倾斜感应", "Tilt"), String(+pen.tilt), binary, (n) => {
    pen.tilt = !!n;
  });
  row("straighten", t("长按拉直", "Hold to straighten"), String(+pen.straighten), binary, (n) => {
    pen.straighten = !!n;
  });
  const { color, width } = board.nib;
  const { pressure, smoothing, tilt } = pen;
  const favorite = { brush: board.brush, width, color, pressure, smoothing, tilt };
  const match = pen.presets.findIndex((p) => JSON.stringify(p) === JSON.stringify(favorite));
  row(
    "favorite",
    (match === -1 ? t("添加到常用笔", "Add to quick brushes") : t("移出常用笔", "Remove from quick brushes")) +
      " · " +
      pen.presets.length +
      "/6",
    String(Number(match !== -1)),
    [""],
    () => {
      if (match === -1) {
        if (pen.presets.length === 6) return board.warn(t("请先移除一支常用笔", "Remove a quick brush first."));
        pen.presets.unshift(favorite);
      } else pen.presets.splice(match, 1);
    }
  );
  controls.push({ kind: "surface", label: t("画笔设置", "Pen settings"), groups, compact: () => false });
}

/** @param board - Active page. @param bar - Trigger. @param controls - Host toolbar. */
export function eraserControl(board: Board, bar: HTMLElement, controls: WhiteboardFormat[]): void {
  const label = board.t("擦除方式", "Eraser mode");
  const items = [
    { label: board.t("对象橡皮擦", "Object eraser"), value: "whole" },
    { label: board.t("像素橡皮擦", "Pixel eraser"), value: "part" }
  ];
  const value = board.pen.partial ? "part" : "whole";
  /** @param next - Chosen mode. */
  function commit(next: string | null): void {
    if (!bar.isConnected || board.readOnly || board.dragging || !next) return;
    board.pen.partial = next === "part";
    if (!saveSettings(board.win, board.pen)) board.warn(board.t("设置仅本次有效", "Settings apply to this session only."));
    board.styleVersion++;
    board.refresh();
  }
  if (board.options.onControls)
    controls.push({ kind: "select", items, label, value, width: board.english ? "134px" : "114px", commit });
  else {
    const select = node(board, "select");
    select.setAttribute("aria-label", label);
    for (const item of items) select.append(new Option(item.label, item.value));
    select.value = value;
    select.onchange = () => commit(select.value);
    bar.append(select);
  }
  sizeControls(board, bar, controls);
}
