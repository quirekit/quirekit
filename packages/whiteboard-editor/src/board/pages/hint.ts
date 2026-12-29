import { defaultTooltipOpenDelay } from "@quirekit/ui/shared";
import { v4 as uuid } from "uuid";
import type { Board } from "../session";

/** @param board - Live workspace. @param strip - Persistent reel owner.
 * @returns Dismissal hook for reordering, navigation and collapse.
 */
export function reelHint(board: Board, strip: HTMLElement): () => void {
  let timer: number | undefined,
    visible = false;
  /** Remove the one shared tooltip, including during thumbnail drag. */
  function hide(): void {
    board.win.clearTimeout(timer);
    if (visible) board.options.onControls?.("pageHint", []);
    visible = false;
  }
  /** @param event - Hover or keyboard focus on a truncated thumbnail. */
  function reveal(event: FocusEvent | PointerEvent): void {
    const tile = (event.target as HTMLElement).closest<HTMLButtonElement>(".qk-board-page");
    if (!tile || !board.options.onControls || (event.relatedTarget instanceof Node && tile.contains(event.relatedTarget))) return;
    if ("pointerType" in event && (event.pointerType === "touch" || event.buttons)) return;
    hide();
    const caption = tile.querySelector("span");
    if (!caption || caption.scrollWidth <= caption.clientWidth) return;
    timer = board.win.setTimeout(() => {
      if (!tile.isConnected || tile.dataset.lifted !== undefined) return;
      tile.id ||= uuid();
      visible = true;
      board.options.onControls?.("pageHint", [
        {
          kind: "pageHint",
          label: tile.getAttribute("aria-label")!,
          target: strip,
          key: tile.id,
          triggerId: tile.id
        }
      ]);
    }, defaultTooltipOpenDelay);
  }
  strip.addEventListener("focusin", reveal);
  strip.addEventListener("pointerover", reveal);
  strip.addEventListener("focusout", hide);
  strip.addEventListener("pointerout", (event) => {
    if (!(event.relatedTarget instanceof Node) || !(event.target as Element).closest(".qk-board-page")?.contains(event.relatedTarget))
      hide();
  });
  strip.addEventListener("pointerdown", hide);
  strip.addEventListener("scroll", hide, { capture: true });
  strip.addEventListener("keydown", hide);
  board.lifetime.signal.addEventListener("abort", () => board.win.clearTimeout(timer), { once: true });
  return hide;
}
