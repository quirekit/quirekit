import { area, paint, node, button } from "../../plugin";
import type { Item, Board, WhiteboardControl } from "../../plugin";

/** @param board - Current immutable artwork. @param item - One candidate.
 * @returns Isolated thumbnail to distinguish equally named cards without drawing neighbouring shapes. */
function thumbnail(board: Board, item: Item): HTMLCanvasElement {
  const canvas = node(board, "canvas");
  canvas.width = 68;
  canvas.height = 52;
  const box = area([item]);
  const ctx = canvas.getContext("2d")!;
  const k = Math.min(60 / Math.max(1, box.width), 44 / Math.max(1, box.height));
  ctx.translate(34, 26);
  ctx.scale(k, k);
  ctx.translate(-box.x - box.width / 2, -box.y - box.height / 2);
  paint(ctx, [item], { inks: board.registry.addInkRenderers,  images: board.images, print: true });
  return canvas;
}

/** @param board - Owning editor. @param slots - Host outlets. @param item - Identity, missing after deletion.
 * @param text - Actual object caption. @param count - Valid ballots. @param chosen - Local ballot.
 * @param execute - Available only for live options in an open round. @returns One complete vote target. */
export function ballot(
  board: Board,
  slots: WhiteboardControl[],
  item: Item | undefined,
  text: string,
  count: number,
  chosen: boolean,
  execute?: () => void
): HTMLElement {
  const row = node(board, "div", "qk-workshop-row");
  if (chosen) row.dataset.selected = "";
  if (item && item.type !== "text") row.append(thumbnail(board, item));
  const caption = node(board, "span", "qk-vote-label", text);
  const total = node(board, "strong", "qk-vote-count", String(count));
  if (!item || !execute) {
    row.append(caption, total);
    return row;
  }
  const label = (chosen ? board.t("撤票 ", "Retract ") : board.t("投给 ", "Vote for ")) + text;
  const icon = chosen ? "circleCheck" : "circle";
  row.dataset.ballot = item.id;
  // The swatch, caption and tally share one action. Let the actual button own keyboard activation.
  row.onclick = (event) => {
    if (event.target instanceof board.win.Element && !event.target.closest("button")) row.querySelector("button")?.click();
  };
  if (board.options.onControls) {
    const target = node(board, "span", "qk-board-slot");
    slots.push({ kind: "ballot", key: "ballot:" + item.id, target, label, icon, text, count, chosen, execute });
    row.append(target);
  } else {
    const control = button(board, label, icon, execute);
    control.setAttribute("aria-pressed", String(chosen));
    control.append(caption, total);
    row.append(control);
  }
  return row;
}
