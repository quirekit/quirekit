import type { QuireKitPopoverPlacement } from "./types";

const opposite = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;

/**
 * Move a surface to the other side of its anchor without changing which edge it aligns with.
 * @param placement - Preferred side and alignment.
 * @returns The opposite side with the same alignment.
 */
export function oppositePopoverPlacement(placement: QuireKitPopoverPlacement): QuireKitPopoverPlacement {
  return placement.replace(/^[a-z]+/u, side => opposite[side as keyof typeof opposite]) as QuireKitPopoverPlacement;
}
