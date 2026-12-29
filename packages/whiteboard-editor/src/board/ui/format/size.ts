import { recordContour } from "../../render/brushes/portable";
import { saveSettings } from "../../model/pen";
import { v4 as uuid } from "uuid";
import { applyStyle as modify, targets } from "../../model/styles";
import { layoutText } from "../../model/objects";
import type { Board } from "../../session";
import type { WhiteboardFormat } from "../../types";
import { button, node } from "../dom";

/** @param board - Live workspace. @param bar - Toolbar. @param controls - Host outlets. */
export function sizeControls(board: Board, bar: HTMLElement, controls: WhiteboardFormat[]): void {
  const eraser = board.tool === "eraser";
  const selected = eraser ? [] : targets(board),
    pen = board.tool === "freedraw";
  const text = selected.some(e => e.type === "text");
  const property = text ? "fontSize" : "strokeWidth";
  const sizes = new Set(selected.filter(e => !text || e.type === "text").map(e => Number(e[property] ?? (text ? 20 : 2))));
  const size = eraser ? board.pen.eraserSize : pen ? board.nib.width : sizes.size === 1 ? Math.round([...sizes][0]!) : null;
  const label = eraser ? board.t("橡皮大小", "Eraser size") : text ? board.t("字号", "Font size") : board.t("线宽", "Stroke width");
  const low = eraser ? 2 : text ? 8 : 1,
    high = eraser ? 96 : text ? 512 : 24;
  const presets = eraser ? [2, 4, 8, 14, 20, 32, 48, 64, 96] : text
    ? [8, 9, 10, 11, 12, 14, 16, 18, 20, 21, 22, 24, 26, 28, 32, 36, 40, 48, 56, 64, 72, 96, 120]
    : [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24];
  const target = node(board, "span", "qk-board-slot qk-board-size");

  // A stroke replaces the scene while the drawing toolbar stays mounted.
  // Only edits to selected objects depend on the scene that supplied the size.
  const selectionScene = pen || eraser ? null : board.scene;
  /** @param delta - Direction of a step, or zero for an explicit size. @param value - Custom or preset value. */
  function apply(delta: number, value?: number): void {
    if (!bar.isConnected || board.readOnly || board.dragging || (selectionScene && board.scene !== selectionScene)) return;
    const next = (current: number) => value ?? Math.max(low, Math.min(high, current + delta * (text ? 2 : 1)));
    if (eraser) {
      board.pen.eraserSize = next(board.pen.eraserSize);
      if (!saveSettings(board.win, board.pen)) board.warn(board.t("设置仅本次有效", "Settings apply to this session only."));
      board.styleVersion++;
      board.refresh();
    } else if (pen) {
      board.nib.width = next(board.nib.width);
      board.refresh();
    } else
      modify(board, e => {
        if (text) return e.type === "text" ? layoutText({ ...e, fontSize: next(Number(e.fontSize ?? 20)) }) : e;
        return recordContour({ ...e, strokeWidth: next(Number(e.strokeWidth ?? 2)) }, board.registry.addInkRenderers);
      });
  }
  /** @param value - Typed or selected size. */
  function commit(value: string | null): void {
    if (!value) return;
    const number = Number(value);
    if (!Number.isInteger(number) || number < low || number > high) {
      board.warn(board.t(label + "范围为 " + low + "–" + high, label + " must be " + low + "–" + high));
      return;
    }
    if (number !== size) apply(0, number);
  }
  if (board.options.onControls) {
    if (size !== null && !presets.includes(size)) presets.push(size);
    const items = presets.sort((a,b) => a-b).map(String).map(value => ({ label: value, value }));
    /** On entry a typed number replaces the old value. Keep the current preset in view in the portaled list. */
    function opened(): void {
      const field = bar.querySelector<HTMLInputElement>(".qk-board-size input[role=combobox]");
      if (!field) return;
      const initial = field.value;
      // The combobox places its own caret on its first open frame. Select after
      // that, or just before fast typing, without overwriting new input.
      function replacePreset(): void {
        if (field && board.owner.activeElement === field && initial === String(size) && field.value === initial)
          field.select();
      }
      field.addEventListener("beforeinput", replacePreset, { once: true });
      board.win.requestAnimationFrame(() => board.win.requestAnimationFrame(() => {
        field.removeEventListener("beforeinput", replacePreset);
        if (!field.isConnected || field.getAttribute("aria-expanded") !== "true") return;
        replacePreset();
        const list = board.owner.getElementById(field.getAttribute("aria-controls") ?? "");
        const option = list?.querySelector<HTMLElement>('[role=option][aria-selected=true]');
        option?.scrollIntoView({ block:"center", inline:"nearest" });
      }));
    }
    controls.push({ kind: "size", opened, label, value: size === null ? null : String(size), items, commit });
  } else {
    const input = node(board, "input"),
      list = node(board, "datalist");
    input.setAttribute("aria-label", label);
    input.type = "number";
    input.min = String(low);
    input.max = String(high);
    input.value = size === null ? "" : String(size);
    list.id = "sizes-" + uuid();
    for (const preset of presets) list.append(new Option(String(preset)));
    input.setAttribute("list", list.id);
    input.onchange = () => commit(input.value);
    target.append(input, list);
  }
  for (const delta of [-1, 1]) {
    if (delta > 0 && !board.options.onControls) bar.append(target);
    const name = eraser
      ? delta > 0 ? board.t("增大橡皮", "Increase eraser size") : board.t("缩小橡皮", "Decrease eraser size")
      : text
      ? delta > 0
        ? board.t("增大字号", "Increase font size")
        : board.t("减小字号", "Decrease font size")
      : delta > 0
      ? board.t("加粗线条", "Thicker stroke")
      : board.t("减细线条", "Thinner stroke");
    const icon = text ? (delta > 0 ? "fontSizeIncrease" : "fontSizeDecrease") : delta > 0 ? "plus" : "minus";
    const disabled = size !== null && (delta > 0 ? size >= high : size <= low);
    const execute = () => apply(delta);
    if (board.options.onControls) {
      const step = { kind: "command" as const, label: name, icon, execute, disabled, className: "qk-board-size-button" };
      if (delta > 0) controls.push(step);
      else controls.splice(controls.length - 1, 0, step);
    } else {
      const control = button(board, name, icon, execute);
      control.classList.add("qk-board-size-button");
      control.disabled = disabled;
      bar.append(control);
    }
  }
}
