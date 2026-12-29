import { arrowPoints } from "../model/arrows";
import { area, center } from "../model/geometry";
import { createItem, stroke } from "../model/objects";
import type { ArrowStyle } from "../model/types";
import { paint } from "../render/paint";
import type { Board } from "../session";
import { button, node } from "./dom";

/** @param board - Current editor. @param style - Shape to preview. @returns The same rounded path and tip as a horizontal gesture. */
function glyph(board: Board, style: ArrowStyle): HTMLCanvasElement {
  const canvas = node(board, "canvas");
  canvas.width = 144;
  canvas.height = 72;
  canvas.setAttribute("aria-hidden", "true");
  const start = { x: 0, y: 0 };
  const arrow = stroke(createItem("arrow", start), arrowPoints(style, start, { x: 140, y: 0 }));
  const pivot = center(area([arrow]));
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(0.78, 0, 0, 0.78, 72 - 0.78 * pivot.x, 36 - 0.78 * pivot.y);
  paint(ctx, [{ ...arrow, strokeWidth: 6, roundness: style==="corner" ? null : { type: 2 }, strokeColor: board.dark ? "#edf1fa" : "#334155" }], {});
  return canvas;
}

/** @param board - Drawing defaults. @param bar - Contextual toolbar for the active drawing tool. */
export function arrowBar(board: Board, bar: HTMLElement): void {
  const choices: [ArrowStyle, string, string][] = [
    ["straight", "直线", "Straight"],
    ["corner", "折线", "Elbow"],
    ["arc", "弧线", "Arc"],
    ["loop", "卷曲", "Loop"],
    ["swoop", "回旋", "Swoop"]
  ];
  for (const [style, zh, en] of choices) {
    const option = button(board, board.t(zh + "箭头", en + " arrow"), "arrowUpRight", () => {
      board.arrowStyle = style;
      for (const control of bar.querySelectorAll("button")) control.setAttribute("aria-pressed", String(control === option));
      board.root.focus({ preventScroll: true });
    });
    option.setAttribute("aria-pressed", String(style === board.arrowStyle));
    option.replaceChildren(glyph(board, style), node(board, "span", "", board.t(zh, en)));
    bar.append(option);
  }
}
