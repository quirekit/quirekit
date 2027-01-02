import type { QuireKitPopoverPlacement } from "../popover";
import type { QuireKitTourLayout, QuireKitTourStep, QuireKitTourWatch } from "./types";

/** Gap between the target and the edge of the uncovered area. */
export const tourSpotlightGap = 6;

/** @param steps - Tour steps. @param id - Current step. @returns Neighbours and position of the step, or undefined when unknown. */
export function readTourPosition(steps: readonly QuireKitTourStep[], id: string | null | undefined) {
  const index = steps.findIndex(step => step.id === id), step = steps[index];
  if (!step) return undefined;
  const previous = steps[index - 1];
  return {
    step, index, total: steps.length, next: steps[index + 1]?.id ?? null,
    /** A finished action cannot be taken back by the tour, so only explanations offer a way back. */
    back: previous && !previous.action ? previous.id : null
  };
}

/** Width and usual height of the explanation with its gap to the target and the window edge. */
const sideRoom = 300 + tourSpotlightGap + 24, blockRoom = 170 + tourSpotlightGap + 24;

/** @param target - Uncovered element. @returns Whether the explanation fits beside it and above or below it. */
function readTourRoom(target: HTMLElement | null) {
  if (!target) return { side: true, block: true };
  const { left, right, top, bottom } = target.getBoundingClientRect();
  return { side: Math.max(left, innerWidth - right) >= sideRoom, block: Math.max(top, innerHeight - bottom) >= blockRoom };
}

/** @param step - Step whose target is on the page. @returns Preferred side, or the other axis when only that one has room. */
export function readTourPlacement(step: QuireKitTourStep): QuireKitPopoverPlacement {
  const placement = step.placement ?? "bottom", room = readTourRoom(step.target());
  if (/^(left|right)/.test(placement)) return room.side ? placement : "bottom";
  return room.block || !room.side ? placement : "right";
}

/** @param target - Uncovered element. @returns Radius parallel to the element's own corners, and whether it leaves no room outside for the explanation. */
export function readTourLayout(target: HTMLElement | null): QuireKitTourLayout {
  const room = readTourRoom(target);
  return {
    radius: target ? (Number.parseFloat(getComputedStyle(target).borderTopLeftRadius) || 0) + tourSpotlightGap : tourSpotlightGap,
    inside: !room.side && !room.block
  };
}

/**
 * Follows what the reader does to the page during one step.
 * @param step - Step on screen; its target has been found.
 * @param watch - Receives layout changes and at most one outcome.
 * @returns Stops following.
 */
export function watchTourStep(step: QuireKitTourStep, watch: QuireKitTourWatch): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined, done = false;
  /** @param notify - Notification sent after the host has handled the same event. */
  const settle = (notify: () => void): void => { done = true; timer = setTimeout(notify); };
  /** @param event - Any click, seen before the host can stop it. */
  const click = (event: MouseEvent): void => {
    if (!done && event.target instanceof Node && step.action?.()?.contains(event.target)) settle(watch.advance);
  };
  /* A framework may replace the element in the same update, so look again once it has settled. */
  const observer = new MutationObserver(() => {
    if (done || step.target()?.isConnected) return;
    clearTimeout(timer);
    timer = setTimeout(() => { if (!done && !step.target()?.isConnected) { done = true; watch.lost(); } });
  });
  /** Measures again, for example after a phone is turned. */
  const resize = (): void => watch.layout(readTourLayout(step.target()));
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("click", click, true);
  observer.observe(document.body, { childList: true, subtree: true });
  return () => { window.removeEventListener("resize", resize); window.removeEventListener("click", click, true); observer.disconnect(); clearTimeout(timer); };
}
